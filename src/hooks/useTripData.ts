import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Query,
  type QuerySnapshot,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getActorFromEmail, isAllowedEmail } from '../lib/formatters';
import { fetchRealtimeThbVnd } from '../lib/fxRealtime';
import {
  getFlightEffectivePrice,
  sanitizeProviderList,
} from '../lib/lookupHelpers';
import {
  buildAuditMeta,
  DEFAULT_FLIGHT_PROVIDERS,
  DEFAULT_HOTEL_PROVIDERS,
  DEFAULT_SETTINGS,
  SEED_BOOKINGS,
  SEED_BUDGET_LINES,
  SEED_CHECKLIST,
  SEED_HOTEL_QUOTES,
  SEED_ITINERARY_DAYS,
  SEED_NOTES,
  SEED_PLACES,
} from '../lib/seedData';
import type {
  ActivityLogEntry,
  ActorId,
  Booking,
  BudgetLine,
  ChecklistItem,
  Expense,
  FlightQuote,
  HotelQuote,
  ItineraryDay,
  ItineraryStop,
  Place,
  SyncStatus,
  TripNote,
  TripSettings,
  UserPhrase,
} from '../types/trip';

const TRIP_ROOT = 'trips/bangkok2027';
const FX_AUTOSYNC_STORAGE_KEY = 'bangkok2027_v2_fx_autosync';
const OLD_V1_STORAGE_KEYS = [
  'bangkok2027_phrase_stars',
  'bangkok2027_translate_providers',
  'bangkok2027_mymemory_email',
  'bangkok2027_translate_cache',
  'bangkok2027_mymemory_quota',
];

function cleanupOldV1Storage() {
  try {
    for (const key of OLD_V1_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage access errors
  }
}

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function toEpochMs(val: unknown): number {
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

function isPermissionDeniedError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const msg = err instanceof Error ? err.message : String(err);
  return (
    code === 'permission-denied' ||
    /permission[-_\s]?denied|missing or insufficient permissions/i.test(msg)
  );
}

function isOfflineError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const msg = err instanceof Error ? err.message : String(err);
  return code === 'unavailable' || /offline/i.test(msg);
}

export function useTripData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [loadingData, setLoadingData] = useState(true);
  const [pendingMap, setPendingMap] = useState<Record<string, boolean>>({});
  const [writeError, setWriteError] = useState<string | null>(null);
  const [lookupRulesBlocked, setLookupRulesBlocked] = useState(false);
  const [phrasesRulesBlocked, setPhrasesRulesBlocked] = useState(false);
  const [migratingBangkok, setMigratingBangkok] = useState(false);

  const [settings, setSettings] = useState<TripSettings | null>(null);
  const [budgetLines, setBudgetLines] = useState<BudgetLine[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [itineraryDays, setItineraryDays] = useState<ItineraryDay[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [notes, setNotes] = useState<TripNote[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [flightQuotes, setFlightQuotes] = useState<FlightQuote[]>([]);
  const [hotelQuotes, setHotelQuotes] = useState<HotelQuote[]>([]);
  const [customPhrases, setCustomPhrases] = useState<UserPhrase[]>([]);

  const [fxAutoSync, setFxAutoSyncState] = useState<boolean>(() => {
    cleanupOldV1Storage();
    try {
      const saved = localStorage.getItem(FX_AUTOSYNC_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [fxFetchState, setFxFetchState] = useState<'idle' | 'fetching' | 'ok' | 'offline' | 'error'>('idle');
  const [fxSource, setFxSource] = useState<string>('Tỷ giá thị trường (30s)');
  const [fxLastCheckedAt, setFxLastCheckedAt] = useState<number>(0);

  const seedAttemptedRef = useRef(false);
  const seedLookupAttemptedRef = useRef(false);
  const settingsDocExistsRef = useRef(false);
  const settingsRef = useRef<TripSettings | null>(null);
  settingsRef.current = settings;

  const actor: ActorId = useMemo(() => {
    return getActorFromEmail(user?.email) ?? 'quan';
  }, [user?.email]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && !isAllowedEmail(nextUser.email)) {
        setAuthError(
          `Email "${nextUser.email ?? 'không rõ'}" không được phép truy cập. Chỉ tài khoản của Quân và Vy mới có quyền.`
        );
        await signOut(auth);
        setUser(null);
        setAuthReady(true);
        return;
      }
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        seedAttemptedRef.current = false;
        seedLookupAttemptedRef.current = false;
        setLoadingData(false);
      }
    });
    return unsub;
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    const trimmed = email.trim().toLowerCase();
    if (!isAllowedEmail(trimmed)) {
      throw new Error('Email này không thuộc danh sách Quân hoặc Vy được phép đăng nhập.');
    }
    const cred = await signInWithEmailAndPassword(auth, trimmed, password);
    if (!isAllowedEmail(cred.user.email)) {
      await signOut(auth);
      throw new Error('Email này không được phép truy cập ứng dụng.');
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    if (!isAllowedEmail(cred.user.email)) {
      const rejected = cred.user.email ?? 'không rõ';
      await signOut(auth);
      throw new Error(
        `Email "${rejected}" không được phép truy cập. Chỉ tài khoản của Quân và Vy mới có quyền.`
      );
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  // Seed initial data ONCE ONLY if meta/seed does not exist
  useEffect(() => {
    if (!authReady || !user || !isAllowedEmail(user.email)) return;
    if (seedAttemptedRef.current) return;
    seedAttemptedRef.current = true;

    const currentActor = getActorFromEmail(user.email) ?? 'quan';
    const currentEmail = user.email ?? '';

    async function ensureSeededOnce() {
      const seedRef = doc(db, `${TRIP_ROOT}/meta/seed`);
      try {
        const seedSnap = await getDoc(seedRef);
        if (seedSnap.exists()) return;

        // Also check settings/main to ensure we never overwrite if cache exists
        const settingsRef = doc(db, `${TRIP_ROOT}/settings/main`);
        const settingsSnap = await getDoc(settingsRef);
        if (settingsSnap.exists()) return;

        // Only run initial seed when online so we don't duplicate from a cold offline second device
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          seedAttemptedRef.current = false;
          return;
        }

        const batch = writeBatch(db);
        const nowServer = serverTimestamp();

        batch.set(seedRef, {
          seeded: true,
          version: 1,
          ...buildAuditMeta(currentActor, nowServer),
        });

        batch.set(settingsRef, {
          ...DEFAULT_SETTINGS,
          ...buildAuditMeta(currentActor, nowServer),
        });

        for (const item of SEED_BUDGET_LINES) {
          const { id, ...rest } = item;
          batch.set(doc(db, `${TRIP_ROOT}/budgetLines/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        for (const day of SEED_ITINERARY_DAYS) {
          const { id, ...rest } = day;
          batch.set(doc(db, `${TRIP_ROOT}/itineraryDays/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        for (const place of SEED_PLACES) {
          const { id, ...rest } = place;
          batch.set(doc(db, `${TRIP_ROOT}/places/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        for (const booking of SEED_BOOKINGS) {
          const { id, ...rest } = booking;
          batch.set(doc(db, `${TRIP_ROOT}/bookings/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        for (const chk of SEED_CHECKLIST) {
          const { id, ...rest } = chk;
          batch.set(doc(db, `${TRIP_ROOT}/checklist/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        for (const n of SEED_NOTES) {
          const { id, ...rest } = n;
          batch.set(doc(db, `${TRIP_ROOT}/notes/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        const logId = createId('log_seed');
        batch.set(doc(db, `${TRIP_ROOT}/activityLog/${logId}`), {
          actor: currentActor,
          actorEmail: currentEmail.slice(0, 120),
          action: 'seed',
          module: 'Hệ thống',
          summary: 'Khởi tạo dữ liệu chuyến đi Bangkok tháng 4/2027',
          clientTimestamp: Date.now(),
          ...buildAuditMeta(currentActor, nowServer),
        });

        await batch.commit();
      } catch (err) {
        // Ignore if another device already created meta/seed concurrently or rules/offline prevent seeding
        if (!isPermissionDeniedError(err) && !isOfflineError(err)) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error('Seed check note:', msg);
        }
      }
    }

    void ensureSeededOnce();
  }, [authReady, user, isOnline]);

  // Seed lookup shortlist ONCE ONLY if meta/seedLookup does not exist (does not touch meta/seed)
  useEffect(() => {
    if (!authReady || !user || !isAllowedEmail(user.email)) return;
    if (seedLookupAttemptedRef.current) return;
    seedLookupAttemptedRef.current = true;

    const currentActor = getActorFromEmail(user.email) ?? 'quan';
    const currentEmail = user.email ?? '';

    async function ensureSeedLookupOnce() {
      const lookupMetaRef = doc(db, `${TRIP_ROOT}/meta/seedLookup`);
      try {
        const snap = await getDoc(lookupMetaRef);
        if (snap.exists()) return;

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          seedLookupAttemptedRef.current = false;
          return;
        }

        const batch = writeBatch(db);
        const nowServer = serverTimestamp();
        const nowMs = Date.now();

        batch.set(lookupMetaRef, {
          seeded: true,
          version: 1,
          ...buildAuditMeta(currentActor, nowServer),
        });

        for (const h of SEED_HOTEL_QUOTES) {
          const { id, ...rest } = h;
          batch.set(doc(db, `${TRIP_ROOT}/hotelQuotes/${id}`), {
            ...rest,
            foundAt: nowMs,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        const logId = createId('log_seed_lookup');
        batch.set(doc(db, `${TRIP_ROOT}/activityLog/${logId}`), {
          actor: currentActor,
          actorEmail: currentEmail.slice(0, 120),
          action: 'seed',
          module: 'Tra cứu',
          summary: 'Nạp gợi ý khách sạn Eleven Hotel Bangkok Sukhumvit 11',
          clientTimestamp: nowMs,
          ...buildAuditMeta(currentActor, nowServer),
        });

        await batch.commit();
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          setLookupRulesBlocked(true);
        } else if (!isOfflineError(err)) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error('Seed lookup check note:', msg);
        }
      }
    }

    void ensureSeedLookupOnce();
  }, [authReady, user, isOnline]);

  // Real-time listeners with metadata tracking for offline/syncing/synced state
  useEffect(() => {
    if (!authReady || !user || !isAllowedEmail(user.email)) return;
    setLoadingData(true);

    const markPending = (key: string, pending: boolean) => {
      setPendingMap((prev) => {
        if (prev[key] === pending) return prev;
        return { ...prev, [key]: pending };
      });
    };

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, `${TRIP_ROOT}/settings/main`),
        { includeMetadataChanges: true },
        (snap) => {
          markPending('settings', snap.metadata.hasPendingWrites);
          settingsDocExistsRef.current = snap.exists();
          if (snap.exists()) {
            const d = snap.data({ serverTimestamps: 'estimate' });
            setSettings({
              startDate: String(d.startDate || DEFAULT_SETTINGS.startDate),
              durationNights:
                typeof d.durationNights === 'number' && d.durationNights >= 1
                  ? Math.round(d.durationNights)
                  : DEFAULT_SETTINGS.durationNights,
              fxThbVnd: Number(d.fxThbVnd || DEFAULT_SETTINGS.fxThbVnd),
              fxUpdatedAt: Number(d.fxUpdatedAt || Date.now()),
              budgetTarget: Number(d.budgetTarget || DEFAULT_SETTINGS.budgetTarget),
              budgetCap: Number(d.budgetCap || DEFAULT_SETTINGS.budgetCap),
              flightProviders: sanitizeProviderList(d.flightProviders, DEFAULT_FLIGHT_PROVIDERS),
              hotelProviders: sanitizeProviderList(d.hotelProviders, DEFAULT_HOTEL_PROVIDERS),
              azureEnabled: Boolean(d.azureEnabled),
              azureKey: typeof d.azureKey === 'string' ? d.azureKey : '',
              azureRegion: typeof d.azureRegion === 'string' ? d.azureRegion : '',
              createdBy: d.createdBy || 'quan',
              updatedBy: d.updatedBy || 'quan',
              updatedAt: toEpochMs(d.updatedAt),
            });
          } else {
            setSettings({
              ...DEFAULT_SETTINGS,
              createdBy: 'quan',
              updatedBy: 'quan',
              updatedAt: Date.now(),
            });
          }
          setLoadingData(false);
        },
        (err) => {
          if (isPermissionDeniedError(err) || isOfflineError(err)) {
            setSettings((prev) =>
              prev ?? {
                ...DEFAULT_SETTINGS,
                createdBy: 'quan',
                updatedBy: 'quan',
                updatedAt: Date.now(),
              }
            );
            setLoadingData(false);
            return;
          }
          handleFirestoreError(err, OperationType.GET, `${TRIP_ROOT}/settings/main`);
        }
      )
    );

    const notifyRulesPending = () => {
      setWriteError(
        'Chưa thể đọc/ghi đường dẫn trips/bangkok2027 trên Firestore do firestore.rules chưa được đồng bộ trên project genial-sequence-fzbz0. Ứng dụng đang hiển thị dữ liệu mặc định Bangkok 23–25/4/2027.'
      );
    };

    const withAuditFallback = <T extends object>(item: T) => ({
      ...item,
      createdBy: 'quan' as ActorId,
      updatedBy: 'quan' as ActorId,
      updatedAt: Date.now(),
    });

    const attachList = <T,>(
      key: string,
      path: string,
      q: Query<DocumentData>,
      mapper: (id: string, data: DocumentData) => T,
      setter: (items: T[]) => void,
      onPermissionDenied?: () => void
    ) => {
      const u = onSnapshot(
        q,
        { includeMetadataChanges: true },
        (snap: QuerySnapshot<DocumentData>) => {
          markPending(key, snap.metadata.hasPendingWrites);
          const list = snap.docs.map((d) =>
            mapper(d.id, d.data({ serverTimestamps: 'estimate' }))
          );
          setter(list);
        },
        (err: unknown) => {
          markPending(key, false);
          if (isPermissionDeniedError(err)) {
            if (onPermissionDenied) {
              onPermissionDenied();
            } else {
              notifyRulesPending();
            }
            return;
          }
          if (isOfflineError(err)) {
            return;
          }
          handleFirestoreError(err, OperationType.LIST, path);
        }
      );
      unsubs.push(u);
    };

    attachList<BudgetLine>(
      'budgetLines',
      `${TRIP_ROOT}/budgetLines`,
      query(collection(db, `${TRIP_ROOT}/budgetLines`), orderBy('order', 'asc'), limit(50)),
      (id, d) => ({
        id,
        categoryKey: d.categoryKey,
        label: d.label,
        plannedVND: Number(d.plannedVND || 0),
        capVND: typeof d.capVND === 'number' ? Number(d.capVND) : undefined,
        order: Number(d.order || 0),
        createdBy: d.createdBy,
        updatedBy: d.updatedBy,
        updatedAt: toEpochMs(d.updatedAt),
      }),
      setBudgetLines,
      () => {
        notifyRulesPending();
        setBudgetLines((prev) =>
          prev.length > 0 ? prev : SEED_BUDGET_LINES.map((b) => withAuditFallback(b))
        );
      }
    );

    attachList<Expense>(
      'expenses',
      `${TRIP_ROOT}/expenses`,
      query(collection(db, `${TRIP_ROOT}/expenses`), limit(500)),
      (id, d) => ({
        id,
        title: d.title,
        category: d.category,
        amount: Number(d.amount || 0),
        currency: d.currency,
        fxRateUsed: Number(d.fxRateUsed || 3600),
        amountVND: Number(d.amountVND || 0),
        paidBy: d.paidBy,
        date: d.date,
        note: d.note || '',
        createdBy: d.createdBy,
        updatedBy: d.updatedBy,
        updatedAt: toEpochMs(d.updatedAt),
      }),
      (items) => {
        const sorted = [...items].sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return Number(b.updatedAt || 0) - Number(a.updatedAt || 0);
        });
        setExpenses(sorted);
      },
      () => {
        notifyRulesPending();
        setExpenses((prev) => prev);
      }
    );

    attachList<ItineraryDay>(
      'itineraryDays',
      `${TRIP_ROOT}/itineraryDays`,
      query(collection(db, `${TRIP_ROOT}/itineraryDays`), orderBy('dayNumber', 'asc'), limit(10)),
      (id, d) => ({
        id,
        dayNumber: Number(d.dayNumber || 1),
        title: d.title,
        summary: d.summary || '',
        stops: Array.isArray(d.stops) ? d.stops : [],
        createdBy: d.createdBy,
        updatedBy: d.updatedBy,
        updatedAt: toEpochMs(d.updatedAt),
      }),
      setItineraryDays,
      () => {
        notifyRulesPending();
        setItineraryDays((prev) =>
          prev.length > 0 ? prev : SEED_ITINERARY_DAYS.map((d) => withAuditFallback(d))
        );
      }
    );

    attachList<Booking>(
      'bookings',
      `${TRIP_ROOT}/bookings`,
      query(collection(db, `${TRIP_ROOT}/bookings`), limit(50)),
      (id, d) => ({
        id,
        type: d.type,
        title: d.title,
        provider: d.provider || '',
        confirmationCode: d.confirmationCode || '',
        dateFrom: d.dateFrom || '',
        dateTo: d.dateTo || '',
        amountVND: Number(d.amountVND || 0),
        status: d.status || 'pending',
        note: d.note || '',
        createdBy: d.createdBy,
        updatedBy: d.updatedBy,
        updatedAt: toEpochMs(d.updatedAt),
      }),
      setBookings,
      () => {
        notifyRulesPending();
        setBookings((prev) =>
          prev.length > 0 ? prev : SEED_BOOKINGS.map((b) => withAuditFallback(b))
        );
      }
    );

    attachList<Place>(
      'places',
      `${TRIP_ROOT}/places`,
      query(collection(db, `${TRIP_ROOT}/places`), limit(100)),
      (id, d) => ({
        id,
        name: d.name,
        nameTh: d.nameTh || '',
        address: d.address || '',
        addressTh: d.addressTh || '',
        category: d.category,
        priceNote: d.priceNote || '',
        hours: d.hours || '',
        rating: d.rating || '',
        source: d.source || '',
        verified: Boolean(d.verified),
        done: Boolean(d.done),
        createdBy: d.createdBy,
        updatedBy: d.updatedBy,
        updatedAt: toEpochMs(d.updatedAt),
      }),
      setPlaces,
      () => {
        notifyRulesPending();
        setPlaces((prev) =>
          prev.length > 0 ? prev : SEED_PLACES.map((p) => withAuditFallback(p))
        );
      }
    );

    attachList<ChecklistItem>(
      'checklist',
      `${TRIP_ROOT}/checklist`,
      query(collection(db, `${TRIP_ROOT}/checklist`), orderBy('order', 'asc'), limit(100)),
      (id, d) => ({
        id,
        title: d.title,
        category: d.category || 'Chuẩn bị',
        done: Boolean(d.done),
        assignee: d.assignee || 'both',
        order: Number(d.order || 0),
        createdBy: d.createdBy,
        updatedBy: d.updatedBy,
        updatedAt: toEpochMs(d.updatedAt),
      }),
      setChecklist,
      () => {
        notifyRulesPending();
        setChecklist((prev) =>
          prev.length > 0 ? prev : SEED_CHECKLIST.map((c) => withAuditFallback(c))
        );
      }
    );

    attachList<TripNote>(
      'notes',
      `${TRIP_ROOT}/notes`,
      query(collection(db, `${TRIP_ROOT}/notes`), limit(50)),
      (id, d) => ({
        id,
        title: d.title,
        content: d.content || '',
        createdBy: d.createdBy,
        updatedBy: d.updatedBy,
        updatedAt: toEpochMs(d.updatedAt),
      }),
      (items) => {
        setNotes([...items].sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0)));
      },
      () => {
        notifyRulesPending();
        setNotes((prev) =>
          prev.length > 0 ? prev : SEED_NOTES.map((n) => withAuditFallback(n))
        );
      }
    );

    attachList<ActivityLogEntry>(
      'activityLog',
      `${TRIP_ROOT}/activityLog`,
      query(
        collection(db, `${TRIP_ROOT}/activityLog`),
        orderBy('clientTimestamp', 'desc'),
        limit(150)
      ),
      (id, d) => ({
        id,
        actor: d.actor,
        actorEmail: d.actorEmail || '',
        action: d.action,
        module: d.module,
        summary: d.summary,
        clientTimestamp: Number(d.clientTimestamp || Date.now()),
        createdBy: d.createdBy,
        updatedBy: d.updatedBy,
        updatedAt: toEpochMs(d.updatedAt),
      }),
      setActivityLog,
      () => {
        notifyRulesPending();
      }
    );

    attachList<FlightQuote>(
      'flightQuotes',
      `${TRIP_ROOT}/flightQuotes`,
      query(collection(db, `${TRIP_ROOT}/flightQuotes`), limit(200)),
      (id, d) => ({
        id,
        from: String(d.from || 'SGN'),
        to: String(d.to || 'BKK'),
        departDate: String(d.departDate || ''),
        returnDate: String(d.returnDate || ''),
        adults: Number(d.adults || 2),
        provider: String(d.provider || ''),
        airline: String(d.airline || ''),
        outboundDepartTime: String(d.outboundDepartTime || ''),
        outboundArriveTime: String(d.outboundArriveTime || ''),
        inboundDepartTime: String(d.inboundDepartTime || ''),
        inboundArriveTime: String(d.inboundArriveTime || ''),
        direct: Boolean(d.direct),
        checkedBaggageIncluded: Boolean(d.checkedBaggageIncluded),
        priceVND: Number(d.priceVND || 0),
        nightRoomExtraVND: Number(d.nightRoomExtraVND || 0),
        link: String(d.link || ''),
        note: String(d.note || ''),
        pinned: Boolean(d.pinned),
        foundAt: Number(d.foundAt || Date.now()),
        userEntered: d.userEntered !== false,
        priceHistory: Array.isArray(d.priceHistory) ? d.priceHistory : [],
        createdBy: d.createdBy || 'quan',
        updatedBy: d.updatedBy || 'quan',
        updatedAt: toEpochMs(d.updatedAt),
      }),
      (items) => {
        setLookupRulesBlocked(false);
        const sorted = [...items].sort((a, b) => getFlightEffectivePrice(a) - getFlightEffectivePrice(b));
        setFlightQuotes(sorted);
      },
      () => {
        setLookupRulesBlocked(true);
        setFlightQuotes([]);
      }
    );

    attachList<HotelQuote>(
      'hotelQuotes',
      `${TRIP_ROOT}/hotelQuotes`,
      query(collection(db, `${TRIP_ROOT}/hotelQuotes`), limit(200)),
      (id, d) => ({
        id,
        name: String(d.name || ''),
        area: String(d.area || ''),
        distanceKm: Number(d.distanceKm || 0),
        pricePerNightTHB: Number(d.pricePerNightTHB || 0),
        nights: Number(d.nights || 4),
        rating: String(d.rating || ''),
        ratingSource: String(d.ratingSource || ''),
        reviewCount: Number(d.reviewCount || 0),
        platform: String(d.platform || ''),
        cancellationPolicy: String(d.cancellationPolicy || ''),
        breakfastIncluded: Boolean(d.breakfastIncluded),
        link: String(d.link || ''),
        note: String(d.note || ''),
        verified: Boolean(d.verified),
        userEntered: Boolean(d.userEntered),
        foundAt: Number(d.foundAt || Date.now()),
        priceHistory: Array.isArray(d.priceHistory) ? d.priceHistory : [],
        createdBy: d.createdBy || 'quan',
        updatedBy: d.updatedBy || 'quan',
        updatedAt: toEpochMs(d.updatedAt),
      }),
      (items) => {
        setLookupRulesBlocked(false);
        const sorted = [...items].sort((a, b) => a.distanceKm - b.distanceKm);
        setHotelQuotes(sorted);
      },
      () => {
        setLookupRulesBlocked(true);
        setHotelQuotes((prev) =>
          prev.length > 0 ? prev : SEED_HOTEL_QUOTES.map((h) => withAuditFallback(h))
        );
      }
    );

    attachList<UserPhrase>(
      'phrases',
      `${TRIP_ROOT}/phrases`,
      query(collection(db, `${TRIP_ROOT}/phrases`), limit(300)),
      (id, d) => ({
        id,
        vi: String(d.vi || ''),
        th: String(d.th || ''),
        pronunciation: String(d.pronunciation || ''),
        category: d.category || 'greetings',
        machine: Boolean(d.machine),
        createdBy: d.createdBy || 'quan',
        updatedBy: d.updatedBy || 'quan',
        updatedAt: toEpochMs(d.updatedAt),
      }),
      (items) => {
        setPhrasesRulesBlocked(false);
        const sorted = [...items].sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
        setCustomPhrases(sorted);
      },
      () => {
        setPhrasesRulesBlocked(true);
        setCustomPhrases([]);
      }
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user]);

  const setFxAutoSync = useCallback((enabled: boolean) => {
    setFxAutoSyncState(enabled);
    try {
      localStorage.setItem(FX_AUTOSYNC_STORAGE_KEY, String(enabled));
    } catch {
      // ignore storage failure
    }
  }, []);

  const syncRealtimeFxNow = useCallback(
    async (writeLogIfChanged = false) => {
      if (!user || !isAllowedEmail(user.email)) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setFxFetchState('offline');
        setFxLastCheckedAt(Date.now());
        return;
      }

      setFxFetchState('fetching');
      try {
        const result = await fetchRealtimeThbVnd();
        setFxSource(result.source);
        setFxLastCheckedAt(result.fetchedAt);
        setFxFetchState('ok');

        const current = settingsRef.current;
        const currentRate = current?.fxThbVnd ?? DEFAULT_SETTINGS.fxThbVnd;
        const rateChanged = result.rate !== currentRate;

        if (current) {
          if (rateChanged) {
            const settingsDocRef = doc(db, `${TRIP_ROOT}/settings/main`);
            const updatePayload = {
              fxThbVnd: result.rate,
              fxUpdatedAt: result.fetchedAt,
              updatedBy: actor,
              updatedAt: serverTimestamp(),
            };
            const createPayload = {
              startDate: current.startDate,
              fxThbVnd: result.rate,
              fxUpdatedAt: result.fetchedAt,
              budgetTarget: current.budgetTarget,
              budgetCap: current.budgetCap,
              createdBy: actor,
              updatedBy: actor,
              updatedAt: serverTimestamp(),
            };
            if (writeLogIfChanged) {
              const batch = writeBatch(db);
              if (settingsDocExistsRef.current) {
                batch.update(settingsDocRef, updatePayload);
              } else {
                batch.set(settingsDocRef, createPayload, { merge: true });
              }
              const logId = createId('log');
              batch.set(doc(db, `${TRIP_ROOT}/activityLog/${logId}`), {
                actor,
                actorEmail: (user.email ?? '').slice(0, 120),
                action: 'update',
                module: 'Tỷ giá',
                summary: `Đồng bộ tỷ giá realtime: 1 THB = ${result.rate.toLocaleString('vi-VN')} ₫`,
                clientTimestamp: Date.now(),
                createdBy: actor,
                updatedBy: actor,
                updatedAt: serverTimestamp(),
              });
              batch.commit().catch(() => {});
            } else if (settingsDocExistsRef.current) {
              updateDoc(settingsDocRef, updatePayload).catch(() => {});
            } else {
              setDoc(settingsDocRef, createPayload, { merge: true }).catch(() => {});
            }
          } else {
            // Update timestamp silently in local view without burning Firestore writes if integer rate is unchanged
            setSettings((prev) => (prev ? { ...prev, fxUpdatedAt: result.fetchedAt } : prev));
          }
        }
      } catch {
        setFxFetchState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
        setFxLastCheckedAt(Date.now());
      }
    },
    [actor, user]
  );

  // Poll realtime exchange rate immediately and every 30 seconds when enabled and online
  useEffect(() => {
    if (!authReady || !user || !isAllowedEmail(user.email) || !fxAutoSync) return;
    if (!isOnline) {
      setFxFetchState('offline');
      return;
    }

    void syncRealtimeFxNow(false);
    const intervalId = window.setInterval(() => {
      void syncRealtimeFxNow(false);
    }, 30_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [authReady, user, fxAutoSync, isOnline, syncRealtimeFxNow]);

  const syncStatus: SyncStatus = useMemo(() => {
    if (!isOnline) return 'offline';
    const hasPending = Object.values(pendingMap).some(Boolean);
    return hasPending ? 'syncing' : 'synced';
  }, [isOnline, pendingMap]);

  // Helper to commit batch optimistically (does not block UI when offline)
  const commitWithLog = useCallback(
    (
      action: ActivityLogEntry['action'],
      module: string,
      summary: string,
      pathForError: string,
      buildWrites: (batch: ReturnType<typeof writeBatch>, nowServer: ReturnType<typeof serverTimestamp>) => void
    ) => {
      if (!user) return;
      setWriteError(null);
      const batch = writeBatch(db);
      const nowServer = serverTimestamp();

      buildWrites(batch, nowServer);

      const logId = createId('log');
      batch.set(doc(db, `${TRIP_ROOT}/activityLog/${logId}`), {
        actor,
        actorEmail: (user.email ?? '').slice(0, 120),
        action,
        module: module.slice(0, 40),
        summary: summary.slice(0, 240),
        clientTimestamp: Date.now(),
        createdBy: actor,
        updatedBy: actor,
        updatedAt: nowServer,
      });

      batch.commit().catch((err) => {
        if (isPermissionDeniedError(err)) {
          setWriteError(
            'Thiếu quyền ghi Firestore (Missing or insufficient permissions). Hãy deploy lại file firestore.rules mới nhất cho project genial-sequence-fzbz0.'
          );
          return;
        }
        const message = err instanceof Error ? err.message : String(err);
        setWriteError(message);
        try {
          handleFirestoreError(err, OperationType.WRITE, pathForError);
        } catch {
          // Error already logged cleanly
        }
      });
    },
    [actor, user]
  );

  // Domain mutation actions
  const updateSettings = useCallback(
    (
      patch: Partial<
        Pick<
          TripSettings,
          'startDate' | 'durationNights' | 'fxThbVnd' | 'fxUpdatedAt' | 'budgetTarget' | 'budgetCap' | 'flightProviders' | 'hotelProviders'
        >
      >,
      logSummary: string
    ) => {
      const current = settingsRef.current ?? {
        ...DEFAULT_SETTINGS,
        createdBy: actor,
        updatedBy: actor,
        updatedAt: Date.now(),
      };

      commitWithLog('update', 'Cài đặt', logSummary, `${TRIP_ROOT}/settings/main`, (batch, nowServer) => {
        const settingsDocRef = doc(db, `${TRIP_ROOT}/settings/main`);
        if (settingsDocExistsRef.current) {
          const updatePayload: Record<string, unknown> = {
            updatedBy: actor,
            updatedAt: nowServer,
          };
          if (patch.startDate !== undefined) updatePayload.startDate = patch.startDate;
          if (patch.durationNights !== undefined) updatePayload.durationNights = patch.durationNights;
          if (patch.fxThbVnd !== undefined) updatePayload.fxThbVnd = patch.fxThbVnd;
          if (patch.fxUpdatedAt !== undefined) updatePayload.fxUpdatedAt = patch.fxUpdatedAt;
          if (patch.budgetTarget !== undefined) updatePayload.budgetTarget = patch.budgetTarget;
          if (patch.budgetCap !== undefined) updatePayload.budgetCap = patch.budgetCap;
          if (patch.flightProviders !== undefined) {
            updatePayload.flightProviders = sanitizeProviderList(
              patch.flightProviders,
              DEFAULT_FLIGHT_PROVIDERS
            );
          }
          if (patch.hotelProviders !== undefined) {
            updatePayload.hotelProviders = sanitizeProviderList(
              patch.hotelProviders,
              DEFAULT_HOTEL_PROVIDERS
            );
          }
          batch.update(settingsDocRef, updatePayload);
        } else {
          const createPayload: Record<string, unknown> = {
            startDate: patch.startDate ?? current.startDate,
            durationNights: patch.durationNights ?? current.durationNights ?? 2,
            fxThbVnd: patch.fxThbVnd ?? current.fxThbVnd,
            fxUpdatedAt: patch.fxUpdatedAt ?? current.fxUpdatedAt,
            budgetTarget: patch.budgetTarget ?? current.budgetTarget,
            budgetCap: patch.budgetCap ?? current.budgetCap,
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          };
          if (patch.flightProviders !== undefined) {
            createPayload.flightProviders = sanitizeProviderList(
              patch.flightProviders,
              DEFAULT_FLIGHT_PROVIDERS
            );
          }
          if (patch.hotelProviders !== undefined) {
            createPayload.hotelProviders = sanitizeProviderList(
              patch.hotelProviders,
              DEFAULT_HOTEL_PROVIDERS
            );
          }
          batch.set(settingsDocRef, createPayload, { merge: true });
        }
      });
    },
    [actor, commitWithLog]
  );

  // Save optional Azure Translator F0 settings directly to settings/main WITHOUT writing activityLog or logging secrets
  const updateAzureTranslationSettings = useCallback(
    async (azureEnabled: boolean, azureKey: string, azureRegion: string): Promise<boolean> => {
      if (!user) return false;
      setWriteError(null);
      const current = settingsRef.current ?? {
        ...DEFAULT_SETTINGS,
        createdBy: actor,
        updatedBy: actor,
        updatedAt: Date.now(),
      };
      const safeKey = azureKey.trim().slice(0, 200);
      const safeRegion = azureRegion.trim().slice(0, 60);
      const settingsDocRef = doc(db, `${TRIP_ROOT}/settings/main`);
      try {
        if (settingsDocExistsRef.current) {
          await updateDoc(settingsDocRef, {
            azureEnabled: Boolean(azureEnabled),
            azureKey: safeKey,
            azureRegion: safeRegion,
            updatedBy: actor,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(
            settingsDocRef,
            {
              startDate: current.startDate,
              fxThbVnd: current.fxThbVnd,
              fxUpdatedAt: current.fxUpdatedAt,
              budgetTarget: current.budgetTarget,
              budgetCap: current.budgetCap,
              azureEnabled: Boolean(azureEnabled),
              azureKey: safeKey,
              azureRegion: safeRegion,
              createdBy: actor,
              updatedBy: actor,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
        return true;
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          setWriteError(
            'Thiếu quyền lưu cài đặt Azure F0: bạn cần deploy lại file firestore.rules mới nhất cho project genial-sequence-fzbz0.'
          );
          return false;
        }
        const message = err instanceof Error ? err.message : String(err);
        setWriteError(message);
        return false;
      }
    },
    [actor, user]
  );

  const updateBudgetLine = useCallback(
    (line: BudgetLine, plannedVND: number, label?: string) => {
      const safePlanned = Math.max(0, Math.min(500_000_000, Math.round(plannedVND)));
      const nextLabel = (label ?? line.label).trim().slice(0, 80) || line.label;
      commitWithLog(
        'update',
        'Ngân sách',
        `Cập nhật kế hoạch "${nextLabel}"`,
        `${TRIP_ROOT}/budgetLines/${line.id}`,
        (batch, nowServer) => {
          batch.update(doc(db, `${TRIP_ROOT}/budgetLines/${line.id}`), {
            label: nextLabel,
            plannedVND: safePlanned,
            order: line.order,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const addExpense = useCallback(
    (input: Omit<Expense, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>) => {
      const id = createId('exp');
      const safeTitle = input.title.trim().slice(0, 120) || 'Chi tiêu';
      const safeNote = input.note.trim().slice(0, 300);
      commitWithLog(
        'create',
        'Chi phí',
        `Thêm chi tiêu "${safeTitle}" (${Math.round(input.amountVND).toLocaleString('vi-VN')} ₫)`,
        `${TRIP_ROOT}/expenses/${id}`,
        (batch, nowServer) => {
          batch.set(doc(db, `${TRIP_ROOT}/expenses/${id}`), {
            title: safeTitle,
            category: input.category,
            amount: input.amount,
            currency: input.currency,
            fxRateUsed: input.fxRateUsed,
            amountVND: Math.round(input.amountVND),
            paidBy: input.paidBy,
            date: input.date,
            note: safeNote,
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const updateExpense = useCallback(
    (expense: Expense, patch: Partial<Omit<Expense, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>>) => {
      const merged = { ...expense, ...patch };
      const safeTitle = merged.title.trim().slice(0, 120) || 'Chi tiêu';
      commitWithLog(
        'update',
        'Chi phí',
        `Sửa chi tiêu "${safeTitle}"`,
        `${TRIP_ROOT}/expenses/${expense.id}`,
        (batch, nowServer) => {
          batch.update(doc(db, `${TRIP_ROOT}/expenses/${expense.id}`), {
            title: safeTitle,
            category: merged.category,
            amount: merged.amount,
            currency: merged.currency,
            fxRateUsed: merged.fxRateUsed,
            amountVND: Math.round(merged.amountVND),
            paidBy: merged.paidBy,
            date: merged.date,
            note: merged.note.trim().slice(0, 300),
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const deleteExpense = useCallback(
    (expense: Expense) => {
      commitWithLog(
        'delete',
        'Chi phí',
        `Xóa chi tiêu "${expense.title}"`,
        `${TRIP_ROOT}/expenses/${expense.id}`,
        (batch) => {
          batch.delete(doc(db, `${TRIP_ROOT}/expenses/${expense.id}`));
        }
      );
    },
    [commitWithLog]
  );

  const updateItineraryStops = useCallback(
    (day: ItineraryDay, nextStops: ItineraryStop[], logSummary: string, action: 'create' | 'update' | 'delete' | 'toggle' = 'update') => {
      const boundedStops = nextStops.slice(0, 25).map((s) => ({
        id: s.id,
        time: s.time.slice(0, 20),
        title: s.title.slice(0, 120),
        placeId: s.placeId.slice(0, 80),
        hours: s.hours.slice(0, 100),
        priceNote: s.priceNote.slice(0, 100),
        note: s.note.slice(0, 200),
        done: Boolean(s.done),
      }));
      commitWithLog(
        action,
        'Lịch trình',
        logSummary,
        `${TRIP_ROOT}/itineraryDays/${day.id}`,
        (batch, nowServer) => {
          batch.update(doc(db, `${TRIP_ROOT}/itineraryDays/${day.id}`), {
            title: day.title.slice(0, 120),
            summary: day.summary.slice(0, 240),
            stops: boundedStops,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const addBooking = useCallback(
    (input: Omit<Booking, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>) => {
      const id = createId('bkg');
      const safeTitle = input.title.trim().slice(0, 120) || 'Đặt chỗ mới';
      commitWithLog(
        'create',
        'Đặt chỗ',
        `Thêm đặt chỗ "${safeTitle}"`,
        `${TRIP_ROOT}/bookings/${id}`,
        (batch, nowServer) => {
          batch.set(doc(db, `${TRIP_ROOT}/bookings/${id}`), {
            type: input.type,
            title: safeTitle,
            provider: input.provider.trim().slice(0, 120),
            confirmationCode: input.confirmationCode.trim().slice(0, 60),
            dateFrom: input.dateFrom.trim().slice(0, 20),
            dateTo: input.dateTo.trim().slice(0, 20),
            amountVND: Math.max(0, Math.round(input.amountVND || 0)),
            status: input.status,
            note: input.note.trim().slice(0, 300),
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const updateBooking = useCallback(
    (booking: Booking, patch: Partial<Omit<Booking, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>>) => {
      const merged = { ...booking, ...patch };
      const safeTitle = merged.title.trim().slice(0, 120) || booking.title;
      commitWithLog(
        'update',
        'Đặt chỗ',
        `Cập nhật đặt chỗ "${safeTitle}"`,
        `${TRIP_ROOT}/bookings/${booking.id}`,
        (batch, nowServer) => {
          batch.update(doc(db, `${TRIP_ROOT}/bookings/${booking.id}`), {
            type: merged.type,
            title: safeTitle,
            provider: merged.provider.trim().slice(0, 120),
            confirmationCode: merged.confirmationCode.trim().slice(0, 60),
            dateFrom: merged.dateFrom.trim().slice(0, 20),
            dateTo: merged.dateTo.trim().slice(0, 20),
            amountVND: Math.max(0, Math.round(merged.amountVND || 0)),
            status: merged.status,
            note: merged.note.trim().slice(0, 300),
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const deleteBooking = useCallback(
    (booking: Booking) => {
      commitWithLog(
        'delete',
        'Đặt chỗ',
        `Xóa đặt chỗ "${booking.title}"`,
        `${TRIP_ROOT}/bookings/${booking.id}`,
        (batch) => {
          batch.delete(doc(db, `${TRIP_ROOT}/bookings/${booking.id}`));
        }
      );
    },
    [commitWithLog]
  );

  const addPlace = useCallback(
    (input: Omit<Place, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>) => {
      const id = createId('plc');
      const safeName = input.name.trim().slice(0, 120) || 'Địa điểm mới';
      commitWithLog(
        'create',
        'Địa điểm',
        `Thêm địa điểm "${safeName}"`,
        `${TRIP_ROOT}/places/${id}`,
        (batch, nowServer) => {
          batch.set(doc(db, `${TRIP_ROOT}/places/${id}`), {
            name: safeName,
            nameTh: input.nameTh.trim().slice(0, 120),
            address: input.address.trim().slice(0, 200),
            addressTh: input.addressTh.trim().slice(0, 200),
            category: input.category,
            priceNote: input.priceNote.trim().slice(0, 120),
            hours: input.hours.trim().slice(0, 120),
            rating: input.rating.trim().slice(0, 40),
            source: input.source.trim().slice(0, 120),
            verified: Boolean(input.verified),
            done: Boolean(input.done),
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const updatePlace = useCallback(
    (place: Place, patch: Partial<Omit<Place, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>>, action: 'update' | 'toggle' = 'update') => {
      const merged = { ...place, ...patch };
      const safeName = merged.name.trim().slice(0, 120) || place.name;
      const logMsg =
        action === 'toggle'
          ? `${merged.done ? 'Đánh dấu đã đến' : 'Bỏ đánh dấu'} "${safeName}"`
          : `Sửa địa điểm "${safeName}"`;
      commitWithLog(
        action,
        'Địa điểm',
        logMsg,
        `${TRIP_ROOT}/places/${place.id}`,
        (batch, nowServer) => {
          batch.update(doc(db, `${TRIP_ROOT}/places/${place.id}`), {
            name: safeName,
            nameTh: merged.nameTh.trim().slice(0, 120),
            address: merged.address.trim().slice(0, 200),
            addressTh: merged.addressTh.trim().slice(0, 200),
            category: merged.category,
            priceNote: merged.priceNote.trim().slice(0, 120),
            hours: merged.hours.trim().slice(0, 120),
            rating: merged.rating.trim().slice(0, 40),
            source: merged.source.trim().slice(0, 120),
            verified: Boolean(merged.verified),
            done: Boolean(merged.done),
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const deletePlace = useCallback(
    (place: Place) => {
      commitWithLog(
        'delete',
        'Địa điểm',
        `Xóa địa điểm "${place.name}"`,
        `${TRIP_ROOT}/places/${place.id}`,
        (batch) => {
          batch.delete(doc(db, `${TRIP_ROOT}/places/${place.id}`));
        }
      );
    },
    [commitWithLog]
  );

  const addChecklistItem = useCallback(
    (title: string, category: string, assignee: 'both' | ActorId) => {
      const id = createId('chk');
      const safeTitle = title.trim().slice(0, 160);
      if (!safeTitle) return;
      const nextOrder = checklist.reduce((max, i) => Math.max(max, i.order), 0) + 1;
      commitWithLog(
        'create',
        'Checklist',
        `Thêm việc cần làm "${safeTitle}"`,
        `${TRIP_ROOT}/checklist/${id}`,
        (batch, nowServer) => {
          batch.set(doc(db, `${TRIP_ROOT}/checklist/${id}`), {
            title: safeTitle,
            category: category.trim().slice(0, 40) || 'Chuẩn bị',
            done: false,
            assignee,
            order: Math.min(200, nextOrder),
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, checklist, commitWithLog]
  );

  const toggleChecklistItem = useCallback(
    (item: ChecklistItem) => {
      const nextDone = !item.done;
      commitWithLog(
        'toggle',
        'Checklist',
        `${nextDone ? 'Hoàn thành' : 'Mở lại'} "${item.title}"`,
        `${TRIP_ROOT}/checklist/${item.id}`,
        (batch, nowServer) => {
          batch.update(doc(db, `${TRIP_ROOT}/checklist/${item.id}`), {
            title: item.title,
            category: item.category,
            done: nextDone,
            assignee: item.assignee,
            order: item.order,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const deleteChecklistItem = useCallback(
    (item: ChecklistItem) => {
      commitWithLog(
        'delete',
        'Checklist',
        `Xóa việc "${item.title}"`,
        `${TRIP_ROOT}/checklist/${item.id}`,
        (batch) => {
          batch.delete(doc(db, `${TRIP_ROOT}/checklist/${item.id}`));
        }
      );
    },
    [commitWithLog]
  );

  const addNote = useCallback(
    (title: string, content: string) => {
      const id = createId('note');
      const safeTitle = title.trim().slice(0, 120) || 'Ghi chú';
      commitWithLog(
        'create',
        'Ghi chú',
        `Thêm ghi chú "${safeTitle}"`,
        `${TRIP_ROOT}/notes/${id}`,
        (batch, nowServer) => {
          batch.set(doc(db, `${TRIP_ROOT}/notes/${id}`), {
            title: safeTitle,
            content: content.trim().slice(0, 1000),
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const deleteNote = useCallback(
    (note: TripNote) => {
      commitWithLog(
        'delete',
        'Ghi chú',
        `Xóa ghi chú "${note.title}"`,
        `${TRIP_ROOT}/notes/${note.id}`,
        (batch) => {
          batch.delete(doc(db, `${TRIP_ROOT}/notes/${note.id}`));
        }
      );
    },
    [commitWithLog]
  );

  // Module 11: Flight Quotes
  const addFlightQuote = useCallback(
    (input: Omit<FlightQuote, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt' | 'priceHistory' | 'foundAt' | 'userEntered'>) => {
      const id = createId('fq');
      const nowMs = Date.now();
      const safeAirline = input.airline.trim().slice(0, 80) || 'Chưa rõ hãng';
      const safeProvider = input.provider.trim().slice(0, 80) || 'Tự nhập';
      const safePrice = Math.max(1, Math.min(500_000_000, Math.round(input.priceVND)));
      const safeExtra = Math.max(0, Math.min(100_000_000, Math.round(input.nightRoomExtraVND || 0)));

      commitWithLog(
        'create',
        'Tra cứu vé',
        `Ghi giá vé ${safeAirline} (${safePrice.toLocaleString('vi-VN')} ₫)`,
        `${TRIP_ROOT}/flightQuotes/${id}`,
        (batch, nowServer) => {
          if (input.pinned) {
            for (const q of flightQuotes) {
              if (q.pinned) {
                batch.update(doc(db, `${TRIP_ROOT}/flightQuotes/${q.id}`), {
                  pinned: false,
                  updatedBy: actor,
                  updatedAt: nowServer,
                });
              }
            }
          }
          batch.set(doc(db, `${TRIP_ROOT}/flightQuotes/${id}`), {
            from: (input.from || 'SGN').trim().toUpperCase().slice(0, 10),
            to: (input.to || 'BKK').trim().toUpperCase().slice(0, 10),
            departDate: input.departDate,
            returnDate: input.returnDate,
            adults: Math.max(1, Math.min(20, Math.round(input.adults || 2))),
            provider: safeProvider,
            airline: safeAirline,
            outboundDepartTime: input.outboundDepartTime.trim().slice(0, 10),
            outboundArriveTime: input.outboundArriveTime.trim().slice(0, 10),
            inboundDepartTime: input.inboundDepartTime.trim().slice(0, 10),
            inboundArriveTime: input.inboundArriveTime.trim().slice(0, 10),
            direct: Boolean(input.direct),
            checkedBaggageIncluded: Boolean(input.checkedBaggageIncluded),
            priceVND: safePrice,
            nightRoomExtraVND: safeExtra,
            link: input.link.trim().slice(0, 400),
            note: input.note.trim().slice(0, 300),
            pinned: Boolean(input.pinned),
            foundAt: nowMs,
            userEntered: true,
            priceHistory: [{ priceVND: safePrice, foundAt: nowMs, provider: safeProvider }],
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog, flightQuotes]
  );

  const updateFlightQuote = useCallback(
    (
      quote: FlightQuote,
      patch: Partial<Omit<FlightQuote, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>>,
      appendPricePoint = false
    ) => {
      const nowMs = Date.now();
      const merged = { ...quote, ...patch };
      const safeAirline = merged.airline.trim().slice(0, 80) || quote.airline;
      const safeProvider = merged.provider.trim().slice(0, 80) || quote.provider;
      const safePrice = Math.max(1, Math.min(500_000_000, Math.round(merged.priceVND)));
      const safeExtra = Math.max(0, Math.min(100_000_000, Math.round(merged.nightRoomExtraVND || 0)));

      let nextHistory = Array.isArray(quote.priceHistory) ? [...quote.priceHistory] : [];
      if (appendPricePoint || safePrice !== quote.priceVND) {
        nextHistory = [
          ...nextHistory,
          { priceVND: safePrice, foundAt: nowMs, provider: safeProvider },
        ].slice(-50);
      }

      commitWithLog(
        'update',
        'Tra cứu vé',
        `Cập nhật giá vé ${safeAirline} (${safePrice.toLocaleString('vi-VN')} ₫)`,
        `${TRIP_ROOT}/flightQuotes/${quote.id}`,
        (batch, nowServer) => {
          batch.update(doc(db, `${TRIP_ROOT}/flightQuotes/${quote.id}`), {
            from: (merged.from || 'SGN').trim().toUpperCase().slice(0, 10),
            to: (merged.to || 'BKK').trim().toUpperCase().slice(0, 10),
            departDate: merged.departDate,
            returnDate: merged.returnDate,
            adults: Math.max(1, Math.min(20, Math.round(merged.adults || 2))),
            provider: safeProvider,
            airline: safeAirline,
            outboundDepartTime: merged.outboundDepartTime.trim().slice(0, 10),
            outboundArriveTime: merged.outboundArriveTime.trim().slice(0, 10),
            inboundDepartTime: merged.inboundDepartTime.trim().slice(0, 10),
            inboundArriveTime: merged.inboundArriveTime.trim().slice(0, 10),
            direct: Boolean(merged.direct),
            checkedBaggageIncluded: Boolean(merged.checkedBaggageIncluded),
            priceVND: safePrice,
            nightRoomExtraVND: safeExtra,
            link: merged.link.trim().slice(0, 400),
            note: merged.note.trim().slice(0, 300),
            pinned: Boolean(merged.pinned),
            foundAt: nowMs,
            userEntered: true,
            priceHistory: nextHistory,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const pinFlightQuote = useCallback(
    (quote: FlightQuote) => {
      const nextPinned = !quote.pinned;
      commitWithLog(
        'toggle',
        'Tra cứu vé',
        nextPinned ? `Ghim phương án "${quote.airline}" đang cân nhắc` : `Bỏ ghim "${quote.airline}"`,
        `${TRIP_ROOT}/flightQuotes/${quote.id}`,
        (batch, nowServer) => {
          if (nextPinned) {
            for (const q of flightQuotes) {
              if (q.id !== quote.id && q.pinned) {
                batch.update(doc(db, `${TRIP_ROOT}/flightQuotes/${q.id}`), {
                  pinned: false,
                  updatedBy: actor,
                  updatedAt: nowServer,
                });
              }
            }
          }
          batch.update(doc(db, `${TRIP_ROOT}/flightQuotes/${quote.id}`), {
            pinned: nextPinned,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog, flightQuotes]
  );

  const deleteFlightQuote = useCallback(
    (quote: FlightQuote) => {
      commitWithLog(
        'delete',
        'Tra cứu vé',
        `Xóa báo giá vé "${quote.airline}"`,
        `${TRIP_ROOT}/flightQuotes/${quote.id}`,
        (batch) => {
          batch.delete(doc(db, `${TRIP_ROOT}/flightQuotes/${quote.id}`));
        }
      );
    },
    [commitWithLog]
  );

  const confirmFlightQuote = useCallback(
    (quote: FlightQuote) => {
      const totalVND = Math.min(500_000_000, getFlightEffectivePrice(quote));
      const bookingId = createId('bkg_flt');
      const flightBudgetLine = budgetLines.find((b) => b.categoryKey === 'flight');
      const noteParts = [
        'Đã chọn, chưa đặt',
        `${quote.direct ? 'Bay thẳng' : 'Nối chuyến'}`,
        `${quote.checkedBaggageIncluded ? 'Gồm hành lý ký gửi' : 'Chưa gồm ký gửi'}`,
        quote.nightRoomExtraVND > 0
          ? `Gồm phụ phí giữ phòng đêm ${quote.nightRoomExtraVND.toLocaleString('vi-VN')} ₫`
          : '',
        quote.note,
      ]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 300);

      commitWithLog(
        'create',
        'Tra cứu vé',
        `Chốt phương án vé "${quote.airline}" (${totalVND.toLocaleString('vi-VN')} ₫) vào Đặt chỗ & Ngân sách`,
        `${TRIP_ROOT}/bookings/${bookingId}`,
        (batch, nowServer) => {
          batch.set(doc(db, `${TRIP_ROOT}/bookings/${bookingId}`), {
            type: 'flight',
            title: `Vé bay ${quote.airline} (${quote.from} ↔ ${quote.to})`.slice(0, 120),
            provider: quote.provider.slice(0, 120),
            confirmationCode: '',
            dateFrom: quote.departDate.slice(0, 20),
            dateTo: quote.returnDate.slice(0, 20),
            amountVND: totalVND,
            status: 'pending',
            note: noteParts,
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });

          if (flightBudgetLine) {
            batch.update(doc(db, `${TRIP_ROOT}/budgetLines/${flightBudgetLine.id}`), {
              label: flightBudgetLine.label,
              plannedVND: totalVND,
              order: flightBudgetLine.order,
              updatedBy: actor,
              updatedAt: nowServer,
            });
          }
        }
      );
    },
    [actor, budgetLines, commitWithLog]
  );

  // Module 12: Hotel Quotes
  const addHotelQuote = useCallback(
    (
      input: Omit<HotelQuote, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt' | 'priceHistory' | 'foundAt'>,
      fxRate: number
    ) => {
      const id = createId('hq');
      const nowMs = Date.now();
      const safeName = input.name.trim().slice(0, 120) || 'Khách sạn mới';
      const safeTHB = Math.max(0, Math.min(100_000, Number(input.pricePerNightTHB || 0)));
      const safeNights = Math.max(1, Math.min(30, Math.round(input.nights || 4)));
      const safePlatform = input.platform.trim().slice(0, 80) || 'Tự nhập';
      const totalVND = safeTHB > 0 ? Math.min(500_000_000, Math.round(safeTHB * safeNights * fxRate)) : 0;

      const initialHistory =
        safeTHB > 0
          ? [
              {
                pricePerNightTHB: safeTHB,
                fxRate: Math.round(fxRate),
                totalVND,
                recordedAt: nowMs,
                platform: safePlatform,
              },
            ]
          : [];

      commitWithLog(
        'create',
        'Tra cứu KS',
        `Thêm khách sạn "${safeName}"${safeTHB > 0 ? ` (${safeTHB} ฿/đêm)` : ''}`,
        `${TRIP_ROOT}/hotelQuotes/${id}`,
        (batch, nowServer) => {
          batch.set(doc(db, `${TRIP_ROOT}/hotelQuotes/${id}`), {
            name: safeName,
            area: input.area.trim().slice(0, 120),
            distanceKm: Math.max(0, Math.min(200, Number(input.distanceKm || 0))),
            pricePerNightTHB: safeTHB,
            nights: safeNights,
            rating: input.rating.trim().slice(0, 40),
            ratingSource: input.ratingSource.trim().slice(0, 80),
            reviewCount: Math.max(0, Math.min(10_000_000, Math.round(input.reviewCount || 0))),
            platform: safePlatform,
            cancellationPolicy: input.cancellationPolicy.trim().slice(0, 160),
            breakfastIncluded: Boolean(input.breakfastIncluded),
            link: input.link.trim().slice(0, 400),
            note: input.note.trim().slice(0, 300),
            verified: Boolean(input.verified),
            userEntered: Boolean(input.userEntered),
            foundAt: nowMs,
            priceHistory: initialHistory,
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const updateHotelQuote = useCallback(
    (
      hotel: HotelQuote,
      patch: Partial<Omit<HotelQuote, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>>,
      fxRate: number,
      appendPricePoint = false
    ) => {
      const nowMs = Date.now();
      const merged = { ...hotel, ...patch };
      const safeName = merged.name.trim().slice(0, 120) || hotel.name;
      const safeTHB = Math.max(0, Math.min(100_000, Number(merged.pricePerNightTHB || 0)));
      const safeNights = Math.max(1, Math.min(30, Math.round(merged.nights || 4)));
      const safePlatform = merged.platform.trim().slice(0, 80) || 'Tự nhập';
      const totalVND = safeTHB > 0 ? Math.min(500_000_000, Math.round(safeTHB * safeNights * fxRate)) : 0;

      let nextHistory = Array.isArray(hotel.priceHistory) ? [...hotel.priceHistory] : [];
      if (safeTHB > 0 && (appendPricePoint || safeTHB !== hotel.pricePerNightTHB)) {
        nextHistory = [
          ...nextHistory,
          {
            pricePerNightTHB: safeTHB,
            fxRate: Math.round(fxRate),
            totalVND,
            recordedAt: nowMs,
            platform: safePlatform,
          },
        ].slice(-50);
      }

      commitWithLog(
        'update',
        'Tra cứu KS',
        `Cập nhật "${safeName}"${safeTHB > 0 ? ` (${safeTHB} ฿/đêm)` : ''}`,
        `${TRIP_ROOT}/hotelQuotes/${hotel.id}`,
        (batch, nowServer) => {
          batch.update(doc(db, `${TRIP_ROOT}/hotelQuotes/${hotel.id}`), {
            name: safeName,
            area: merged.area.trim().slice(0, 120),
            distanceKm: Math.max(0, Math.min(200, Number(merged.distanceKm || 0))),
            pricePerNightTHB: safeTHB,
            nights: safeNights,
            rating: merged.rating.trim().slice(0, 40),
            ratingSource: merged.ratingSource.trim().slice(0, 80),
            reviewCount: Math.max(0, Math.min(10_000_000, Math.round(merged.reviewCount || 0))),
            platform: safePlatform,
            cancellationPolicy: merged.cancellationPolicy.trim().slice(0, 160),
            breakfastIncluded: Boolean(merged.breakfastIncluded),
            link: merged.link.trim().slice(0, 400),
            note: merged.note.trim().slice(0, 300),
            verified: Boolean(merged.verified),
            userEntered: Boolean(merged.userEntered),
            foundAt: nowMs,
            priceHistory: nextHistory,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const deleteHotelQuote = useCallback(
    (hotel: HotelQuote) => {
      commitWithLog(
        'delete',
        'Tra cứu KS',
        `Xóa khách sạn "${hotel.name}" khỏi shortlist`,
        `${TRIP_ROOT}/hotelQuotes/${hotel.id}`,
        (batch) => {
          batch.delete(doc(db, `${TRIP_ROOT}/hotelQuotes/${hotel.id}`));
        }
      );
    },
    [commitWithLog]
  );

  const confirmHotelQuote = useCallback(
    (hotel: HotelQuote, checkinDate: string, checkoutDate: string, totalVND: number) => {
      const safeTotal = Math.max(0, Math.min(500_000_000, Math.round(totalVND)));
      const bookingId = createId('bkg_htl');
      const hotelBudgetLine = budgetLines.find((b) => b.categoryKey === 'hotel');
      const noteParts = [
        'Đã chọn, chưa đặt',
        `${hotel.pricePerNightTHB} ฿/đêm × ${hotel.nights} đêm`,
        hotel.breakfastIncluded ? 'Có bữa sáng' : 'Không bữa sáng',
        hotel.cancellationPolicy ? `Hủy: ${hotel.cancellationPolicy}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 300);

      commitWithLog(
        'create',
        'Tra cứu KS',
        `Chốt khách sạn "${hotel.name}" (${safeTotal.toLocaleString('vi-VN')} ₫) vào Đặt chỗ & Ngân sách`,
        `${TRIP_ROOT}/bookings/${bookingId}`,
        (batch, nowServer) => {
          batch.set(doc(db, `${TRIP_ROOT}/bookings/${bookingId}`), {
            type: 'hotel',
            title: hotel.name.slice(0, 120),
            provider: (hotel.platform || 'Tự nhập').slice(0, 120),
            confirmationCode: '',
            dateFrom: checkinDate.slice(0, 20),
            dateTo: checkoutDate.slice(0, 20),
            amountVND: safeTotal,
            status: 'pending',
            note: noteParts,
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });

          if (hotelBudgetLine && safeTotal > 0) {
            batch.update(doc(db, `${TRIP_ROOT}/budgetLines/${hotelBudgetLine.id}`), {
              label: hotelBudgetLine.label,
              plannedVND: safeTotal,
              order: hotelBudgetLine.order,
              updatedBy: actor,
              updatedAt: nowServer,
            });
          }
        }
      );
    },
    [actor, budgetLines, commitWithLog]
  );

  // Module 13: Custom Phrases (Firestore collection `phrases`)
  const addCustomPhrase = useCallback(
    (input: Omit<UserPhrase, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>) => {
      const id = createId('phr');
      const safeVi = input.vi.trim().slice(0, 160);
      const safeTh = input.th.trim().slice(0, 200);
      const safePronunciation = input.pronunciation.trim().slice(0, 240);
      if (!safeVi || !safeTh) return;

      commitWithLog(
        'create',
        'Giao tiếp',
        `Thêm cụm từ riêng "${safeVi}"`,
        `${TRIP_ROOT}/phrases/${id}`,
        (batch, nowServer) => {
          batch.set(doc(db, `${TRIP_ROOT}/phrases/${id}`), {
            vi: safeVi,
            th: safeTh,
            pronunciation: safePronunciation,
            category: input.category,
            ...(input.machine ? { machine: true } : {}),
            createdBy: actor,
            updatedBy: actor,
            updatedAt: nowServer,
          });
        }
      );
    },
    [actor, commitWithLog]
  );

  const deleteCustomPhrase = useCallback(
    (phrase: UserPhrase) => {
      commitWithLog(
        'delete',
        'Giao tiếp',
        `Xóa cụm từ riêng "${phrase.vi}"`,
        `${TRIP_ROOT}/phrases/${phrase.id}`,
        (batch) => {
          batch.delete(doc(db, `${TRIP_ROOT}/phrases/${phrase.id}`));
        }
      );
    },
    [commitWithLog]
  );

  const needsBangkokMigration = useMemo(() => {
    if (loadingData || !settings) return false;
    const isOldStartDate = settings.startDate !== DEFAULT_SETTINGS.startDate;
    const hasExtraDays = itineraryDays.length > SEED_ITINERARY_DAYS.length;
    return isOldStartDate || hasExtraDays;
  }, [loadingData, settings, itineraryDays.length]);

  const migrateToBangkok = useCallback(
    async (options?: { resetExpenses?: boolean; resetNotes?: boolean }): Promise<boolean> => {
      if (!user || !isAllowedEmail(user.email)) return false;
      setMigratingBangkok(true);
      setWriteError(null);

      try {
        const currentActor = getActorFromEmail(user.email) ?? 'quan';
        const currentEmail = user.email ?? '';
        const nowServer = serverTimestamp();
        const nowMs = Date.now();

        const replaceCollectionIds = async (
          colName: string,
          keepIds: Set<string>
        ) => {
          const snap = await getDocs(collection(db, `${TRIP_ROOT}/${colName}`));
          const toDelete = snap.docs.filter((d) => !keepIds.has(d.id));
          for (let i = 0; i < toDelete.length; i += 350) {
            const delBatch = writeBatch(db);
            for (const d of toDelete.slice(i, i + 350)) {
              delBatch.delete(d.ref);
            }
            await delBatch.commit();
          }
        };

        // 1. Delete obsolete records in deletable collections (ignore lookup if rules block)
        await replaceCollectionIds(
          'budgetLines',
          new Set(SEED_BUDGET_LINES.map((b) => b.id))
        );
        await replaceCollectionIds(
          'places',
          new Set(SEED_PLACES.map((p) => p.id))
        );
        await replaceCollectionIds(
          'bookings',
          new Set(SEED_BOOKINGS.map((b) => b.id))
        );
        await replaceCollectionIds(
          'checklist',
          new Set(SEED_CHECKLIST.map((c) => c.id))
        );
        await replaceCollectionIds(
          'itineraryDays',
          new Set(SEED_ITINERARY_DAYS.map((d) => d.id))
        );
        if (options?.resetExpenses) {
          await replaceCollectionIds('expenses', new Set());
        }
        if (options?.resetNotes) {
          await replaceCollectionIds(
            'notes',
            new Set(SEED_NOTES.map((n) => n.id))
          );
        }

        // 2. Write Bangkok 3N2D settings + seed collections
        const batch = writeBatch(db);
        const settingsRef = doc(db, `${TRIP_ROOT}/settings/main`);
        const settingsPayload: Record<string, unknown> = {
          startDate: DEFAULT_SETTINGS.startDate,
          durationNights: DEFAULT_SETTINGS.durationNights,
          fxThbVnd: DEFAULT_SETTINGS.fxThbVnd,
          fxUpdatedAt: nowMs,
          budgetTarget: DEFAULT_SETTINGS.budgetTarget,
          budgetCap: DEFAULT_SETTINGS.budgetCap,
          flightProviders: DEFAULT_FLIGHT_PROVIDERS,
          hotelProviders: DEFAULT_HOTEL_PROVIDERS,
          updatedBy: currentActor,
          updatedAt: nowServer,
        };
        if (settings) {
          batch.update(settingsRef, settingsPayload);
        } else {
          batch.set(settingsRef, {
            ...settingsPayload,
            createdBy: currentActor,
          });
        }

        for (const item of SEED_BUDGET_LINES) {
          const { id, ...rest } = item;
          batch.set(doc(db, `${TRIP_ROOT}/budgetLines/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        // itineraryDays has delete:false in rules, so overwrite day_1..day_5 safely
        for (const day of SEED_ITINERARY_DAYS) {
          const { id, ...rest } = day;
          const existingDay = itineraryDays.find((d) => d.id === id);
          if (existingDay) {
            batch.update(doc(db, `${TRIP_ROOT}/itineraryDays/${id}`), {
              title: rest.title,
              summary: rest.summary,
              stops: rest.stops,
              updatedBy: currentActor,
              updatedAt: nowServer,
            });
          } else {
            batch.set(doc(db, `${TRIP_ROOT}/itineraryDays/${id}`), {
              ...rest,
              ...buildAuditMeta(currentActor, nowServer),
            });
          }
        }

        for (const place of SEED_PLACES) {
          const { id, ...rest } = place;
          batch.set(doc(db, `${TRIP_ROOT}/places/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        for (const booking of SEED_BOOKINGS) {
          const { id, ...rest } = booking;
          batch.set(doc(db, `${TRIP_ROOT}/bookings/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        for (const chk of SEED_CHECKLIST) {
          const { id, ...rest } = chk;
          batch.set(doc(db, `${TRIP_ROOT}/checklist/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        for (const n of SEED_NOTES) {
          const { id, ...rest } = n;
          batch.set(doc(db, `${TRIP_ROOT}/notes/${id}`), {
            ...rest,
            ...buildAuditMeta(currentActor, nowServer),
          });
        }

        const logId = createId('log_migrate_bkk');
        batch.set(doc(db, `${TRIP_ROOT}/activityLog/${logId}`), {
          actor: currentActor,
          actorEmail: currentEmail.slice(0, 120),
          action: 'seed',
          module: 'Hệ thống',
          summary: 'Cập nhật toàn bộ dữ liệu sang Bangkok 3N2Đ (23–25/4/2027, mục tiêu 25tr/trần 30tr)',
          clientTimestamp: nowMs,
          ...buildAuditMeta(currentActor, nowServer),
        });

        await batch.commit();

        // 3. Best-effort replace hotelQuotes with Eleven Hotel Bangkok (may be blocked if lookup rules un-deployed)
        try {
          await replaceCollectionIds(
            'hotelQuotes',
            new Set(SEED_HOTEL_QUOTES.map((h) => h.id))
          );
          const hBatch = writeBatch(db);
          for (const h of SEED_HOTEL_QUOTES) {
            const { id, ...rest } = h;
            hBatch.set(doc(db, `${TRIP_ROOT}/hotelQuotes/${id}`), {
              ...rest,
              foundAt: nowMs,
              ...buildAuditMeta(currentActor, nowServer),
            });
          }
          await hBatch.commit();
        } catch (hotelErr) {
          if (isPermissionDeniedError(hotelErr)) {
            setLookupRulesBlocked(true);
          }
        }

        return true;
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          setWriteError(
            'Không đủ quyền ghi vào Firestore khi cập nhật dữ liệu Bangkok. Hãy kiểm tra quy tắc bảo mật trên Firebase Console.'
          );
        } else {
          const msg = err instanceof Error ? err.message : String(err);
          setWriteError(`Cập nhật dữ liệu Bangkok thất bại: ${msg}`);
        }
        return false;
      } finally {
        setMigratingBangkok(false);
      }
    },
    [user, settings, itineraryDays]
  );

  return {
    user,
    actor,
    authReady,
    authError,
    isOnline,
    syncStatus,
    loadingData,
    writeError,
    lookupRulesBlocked,
    phrasesRulesBlocked,
    needsBangkokMigration,
    migratingBangkok,
    migrateToBangkok,
    fxAutoSync,
    fxFetchState,
    fxSource,
    fxLastCheckedAt,
    setFxAutoSync,
    syncRealtimeFxNow,
    settings,
    budgetLines,
    expenses,
    itineraryDays,
    bookings,
    places,
    checklist,
    notes,
    activityLog,
    flightQuotes,
    hotelQuotes,
    customPhrases,
    login,
    loginWithGoogle,
    logout,
    updateSettings,
    updateAzureTranslationSettings,
    updateBudgetLine,
    addExpense,
    updateExpense,
    deleteExpense,
    updateItineraryStops,
    addBooking,
    updateBooking,
    deleteBooking,
    addPlace,
    updatePlace,
    deletePlace,
    addChecklistItem,
    toggleChecklistItem,
    deleteChecklistItem,
    addNote,
    deleteNote,
    addFlightQuote,
    updateFlightQuote,
    pinFlightQuote,
    deleteFlightQuote,
    confirmFlightQuote,
    addHotelQuote,
    updateHotelQuote,
    deleteHotelQuote,
    confirmHotelQuote,
    addCustomPhrase,
    deleteCustomPhrase,
  };
}
