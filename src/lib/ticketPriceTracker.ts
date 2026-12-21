export type FareLegId = 'SGN-BKK' | 'BKK-SGN';

export interface FareLegMeta {
  id: FareLegId;
  from: 'SGN' | 'BKK';
  to: 'BKK' | 'SGN';
  title: string;
  routeLabel: string;
  defaultDate: string;
}

export interface DailyFareRecord {
  leg: FareLegId;
  flightDate: string; // YYYY-MM-DD
  recordedDate: string; // YYYY-MM-DD
  priceVnd: number | null;
  airline: string | null;
  sourceUrl: string | null;
  manual: boolean;
  updatedAt: number;
}

export type FareRecordMap = Record<string, DailyFareRecord>;

export interface SelectedFareDates {
  'SGN-BKK': string;
  'BKK-SGN': string;
}

export interface FareDelta {
  diffVnd: number;
  percent: number;
  direction: 'up' | 'down' | 'flat';
  comparedToDate: string;
  comparedPriceVnd: number;
}

export type RoundTripStatus = 'incomplete' | 'ok' | 'warn' | 'over';

export interface RoundTripSummary {
  status: RoundTripStatus;
  totalVnd: number | null;
  diffFromTargetVnd: number | null;
  diffFromCapVnd: number | null;
}

export interface TicketPriceApiResponse {
  price_vnd: number | null;
  airline: string | null;
  source_url: string | null;
  sources?: Array<{ url: string; title?: string }>;
}

export const FARE_TARGET_VND = 8_000_000;
export const FARE_CAP_VND = 9_500_000;
export const PASSENGERS = 2;

export const DEFAULT_OUTBOUND_DATE = '2027-04-23';
export const DEFAULT_INBOUND_DATE = '2027-04-25';

export const FARE_LEGS: FareLegMeta[] = [
  {
    id: 'SGN-BKK',
    from: 'SGN',
    to: 'BKK',
    title: 'Chặng đi',
    routeLabel: 'SGN → BKK',
    defaultDate: DEFAULT_OUTBOUND_DATE,
  },
  {
    id: 'BKK-SGN',
    from: 'BKK',
    to: 'SGN',
    title: 'Chặng về',
    routeLabel: 'BKK → SGN',
    defaultDate: DEFAULT_INBOUND_DATE,
  },
];

const RECORDS_STORAGE_KEY = 'bangkok2027_ticket_prices_v1';
const DATES_STORAGE_KEY = 'bangkok2027_ticket_dates_v1';
const API_TIMEOUT_MS = 45_000;

export function buildRecordKey(
  leg: FareLegId,
  flightDate: string,
  recordedDate: string
): string {
  return `${leg}|${flightDate}|${recordedDate}`;
}

export function getTodayLocalISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function formatDateDDMMYYYY(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function formatShortDateDDMM(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

export function formatFareVND(value: number): string {
  return `${Math.round(value).toLocaleString('vi-VN')} ₫`;
}

export function formatPercentVN(value: number): string {
  const abs = Math.abs(value);
  return `${abs.toLocaleString('vi-VN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function loadSelectedDates(): SelectedFareDates {
  const fallback: SelectedFareDates = {
    'SGN-BKK': DEFAULT_OUTBOUND_DATE,
    'BKK-SGN': DEFAULT_INBOUND_DATE,
  };
  try {
    const raw = window.localStorage.getItem(DATES_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Record<FareLegId, unknown>>;
    const out =
      typeof parsed['SGN-BKK'] === 'string' && isValidIsoDate(parsed['SGN-BKK'])
        ? parsed['SGN-BKK']
        : fallback['SGN-BKK'];
    const inn =
      typeof parsed['BKK-SGN'] === 'string' && isValidIsoDate(parsed['BKK-SGN'])
        ? parsed['BKK-SGN']
        : fallback['BKK-SGN'];
    return { 'SGN-BKK': out, 'BKK-SGN': inn };
  } catch {
    return fallback;
  }
}

export function saveSelectedDates(dates: SelectedFareDates): void {
  try {
    window.localStorage.setItem(DATES_STORAGE_KEY, JSON.stringify(dates));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function loadFareRecords(): FareRecordMap {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }

    const clean: FareRecordMap = {};
    for (const [k, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      const r = value as Partial<DailyFareRecord>;
      if (r.leg !== 'SGN-BKK' && r.leg !== 'BKK-SGN') continue;
      if (typeof r.flightDate !== 'string' || !isValidIsoDate(r.flightDate)) continue;
      if (typeof r.recordedDate !== 'string' || !isValidIsoDate(r.recordedDate)) continue;

      const priceVnd =
        typeof r.priceVnd === 'number' && Number.isFinite(r.priceVnd) && r.priceVnd > 0
          ? Math.round(r.priceVnd)
          : null;
      const airline =
        typeof r.airline === 'string' && r.airline.trim().length > 0
          ? r.airline.trim()
          : null;
      const sourceUrl = isSafeHttpUrl(r.sourceUrl) ? r.sourceUrl.trim() : null;
      const manual = Boolean(r.manual);

      // Guard persisted non-manual records: price requires sourceUrl
      const safePrice = manual || sourceUrl ? priceVnd : null;

      clean[k] = {
        leg: r.leg,
        flightDate: r.flightDate,
        recordedDate: r.recordedDate,
        priceVnd: safePrice,
        airline: safePrice !== null ? airline : null,
        sourceUrl: safePrice !== null ? sourceUrl : null,
        manual,
        updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
      };
    }

    return clean;
  } catch {
    return {};
  }
}

export function upsertFareRecord(
  current: FareRecordMap,
  record: DailyFareRecord
): FareRecordMap {
  const key = buildRecordKey(record.leg, record.flightDate, record.recordedDate);
  const next: FareRecordMap = {
    ...current,
    [key]: record,
  };
  try {
    window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private mode failures
  }
  return next;
}

export function getTodayRecord(
  records: FareRecordMap,
  leg: FareLegId,
  flightDate: string,
  todayIso: string
): DailyFareRecord | null {
  return records[buildRecordKey(leg, flightDate, todayIso)] ?? null;
}

export function getPreviousRecordBeforeToday(
  records: FareRecordMap,
  leg: FareLegId,
  flightDate: string,
  todayIso: string
): DailyFareRecord | null {
  const candidates = Object.values(records)
    .filter(
      (r) =>
        r.leg === leg &&
        r.flightDate === flightDate &&
        r.recordedDate < todayIso &&
        r.priceVnd !== null
    )
    .sort((a, b) => b.recordedDate.localeCompare(a.recordedDate));

  return candidates[0] ?? null;
}

export function getHistoryForLegDate(
  records: FareRecordMap,
  leg: FareLegId,
  flightDate: string
): DailyFareRecord[] {
  return Object.values(records)
    .filter(
      (r) => r.leg === leg && r.flightDate === flightDate && r.priceVnd !== null
    )
    .sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));
}

export function getLowestRecord(
  records: FareRecordMap,
  leg: FareLegId,
  flightDate: string
): DailyFareRecord | null {
  const history = getHistoryForLegDate(records, leg, flightDate);
  if (history.length === 0) return null;

  return history.reduce((best, curr) => {
    if (best.priceVnd === null) return curr;
    if (curr.priceVnd === null) return best;
    return curr.priceVnd < best.priceVnd ? curr : best;
  });
}

export function computeDelta(
  todayPrice: number | null,
  previousRecord: DailyFareRecord | null
): FareDelta | null {
  if (todayPrice === null || !previousRecord || previousRecord.priceVnd === null) {
    return null;
  }

  const diffVnd = todayPrice - previousRecord.priceVnd;
  const percent =
    previousRecord.priceVnd > 0 ? (diffVnd / previousRecord.priceVnd) * 100 : 0;
  const direction: FareDelta['direction'] =
    diffVnd > 0 ? 'up' : diffVnd < 0 ? 'down' : 'flat';

  return {
    diffVnd,
    percent,
    direction,
    comparedToDate: previousRecord.recordedDate,
    comparedPriceVnd: previousRecord.priceVnd,
  };
}

export function computeRoundTripSummary(
  outboundPrice: number | null,
  inboundPrice: number | null
): RoundTripSummary {
  if (outboundPrice === null || inboundPrice === null) {
    return {
      status: 'incomplete',
      totalVnd: null,
      diffFromTargetVnd: null,
      diffFromCapVnd: null,
    };
  }

  const totalVnd = (outboundPrice + inboundPrice) * PASSENGERS;
  const status: RoundTripStatus =
    totalVnd <= FARE_TARGET_VND
      ? 'ok'
      : totalVnd <= FARE_CAP_VND
        ? 'warn'
        : 'over';

  return {
    status,
    totalVnd,
    diffFromTargetVnd: totalVnd - FARE_TARGET_VND,
    diffFromCapVnd: totalVnd - FARE_CAP_VND,
  };
}

export function parseManualVndInput(raw: string): number | null {
  const digitsOnly = raw.replace(/[^\d]/g, '');
  if (!digitsOnly) return null;
  const num = Number(digitsOnly);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

export async function fetchLegFareFromApi(params: {
  from: 'SGN' | 'BKK';
  to: 'BKK' | 'SGN';
  date: string;
}): Promise<TicketPriceApiResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const response = await fetch('/api/ticket-prices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: params.from,
        to: params.to,
        date: params.date,
      }),
      signal: controller.signal,
    });

    const data: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const serverMsg =
        data &&
        typeof data === 'object' &&
        'error' in data &&
        typeof (data as { error?: unknown }).error === 'string'
          ? (data as { error: string }).error
          : 'Không thể tra cứu giá vé lúc này.';
      throw new Error(serverMsg);
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Phản hồi từ máy chủ không hợp lệ.');
    }

    const record = data as Record<string, unknown>;
    const rawPrice = record.price_vnd;
    const rawAirline = record.airline;
    const rawUrl = record.source_url;

    const validPrice =
      typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice > 0
        ? Math.round(rawPrice)
        : null;
    const validAirline =
      typeof rawAirline === 'string' && rawAirline.trim().length > 0
        ? rawAirline.trim()
        : null;
    const validUrl = isSafeHttpUrl(rawUrl) ? rawUrl.trim() : null;

    // Enforce anti-hallucination rule on client side as well
    if (validPrice === null || validUrl === null) {
      return {
        price_vnd: null,
        airline: null,
        source_url: null,
        sources: Array.isArray(record.sources)
          ? (record.sources as Array<{ url: string; title?: string }>)
          : [],
      };
    }

    return {
      price_vnd: validPrice,
      airline: validAirline,
      source_url: validUrl,
      sources: Array.isArray(record.sources)
        ? (record.sources as Array<{ url: string; title?: string }>)
        : [],
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Hết thời gian chờ phản hồi. Vui lòng thử lại.');
    }
    if (err instanceof Error) {
      throw err;
    }
    throw new Error('Không thể kết nối máy chủ để cập nhật giá vé.');
  } finally {
    window.clearTimeout(timeoutId);
  }
}
