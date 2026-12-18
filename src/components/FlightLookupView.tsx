import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  History,
  Pin,
  PinOff,
  Plane,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import {
  addDaysISO,
  formatCompactVND,
  formatDateTimeVN,
  formatDateVN,
  formatVND,
} from '../lib/formatters';
import {
  buildProviderUrl,
  formatYYMMDD,
  getFlightEffectivePrice,
  getFlightRouteKey,
  isNightFlight,
} from '../lib/lookupHelpers';
import { DEFAULT_FLIGHT_PROVIDERS, FLIGHT_REFERENCE_NOTE } from '../lib/seedData';
import type {
  BudgetLine,
  FlightQuote,
  ModuleId,
  TripSettings,
} from '../types/trip';
import { LingnanCard } from './LingnanMotifs';
import { MiniPriceChart } from './MiniPriceChart';

interface FlightLookupViewProps {
  settings: TripSettings;
  budgetLines: BudgetLine[];
  flightQuotes: FlightQuote[];
  isOnline: boolean;
  rulesBlocked?: boolean;
  onUpdateStartDate: (newStartDate: string) => void;
  onAddQuote: (
    data: Omit<FlightQuote, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt' | 'priceHistory' | 'foundAt' | 'userEntered'>
  ) => void;
  onUpdateQuote: (
    quote: FlightQuote,
    patch: Partial<Omit<FlightQuote, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>>,
    appendPricePoint?: boolean
  ) => void;
  onPinQuote: (quote: FlightQuote) => void;
  onDeleteQuote: (quote: FlightQuote) => void;
  onConfirmQuote: (quote: FlightQuote) => void;
  onNavigate: (module: ModuleId) => void;
}

export const FlightLookupView: React.FC<FlightLookupViewProps> = ({
  settings,
  budgetLines,
  flightQuotes,
  isOnline,
  rulesBlocked = false,
  onUpdateStartDate,
  onAddQuote,
  onUpdateQuote,
  onPinQuote,
  onDeleteQuote,
  onConfirmQuote,
  onNavigate,
}) => {
  const [fromCode, setFromCode] = useState('SGN');
  const [toCode, setToCode] = useState('CAN');
  const [departDate, setDepartDate] = useState(settings.startDate || '');
  const [returnDate, setReturnDate] = useState(
    settings.startDate ? addDaysISO(settings.startDate, 4) : ''
  );
  const [adults, setAdults] = useState(2);
  const [quickStartInput, setQuickStartInput] = useState(settings.startDate || '');

  const [offlineMsg, setOfflineMsg] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [confirmedMsg, setConfirmedMsg] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Add / Edit / Update Price Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FlightQuote | null>(null);
  const [priceUpdateOnly, setPriceUpdateOnly] = useState(false);

  const [provider, setProvider] = useState('Google Flights');
  const [airline, setAirline] = useState('');
  const [outDep, setOutDep] = useState('');
  const [outArr, setOutArr] = useState('');
  const [inDep, setInDep] = useState('');
  const [inArr, setInArr] = useState('');
  const [direct, setDirect] = useState(true);
  const [baggage, setBaggage] = useState(true);
  const [priceVND, setPriceVND] = useState('');
  const [nightExtraVND, setNightExtraVND] = useState('0');
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [pinned, setPinned] = useState(false);

  const providers =
    settings.flightProviders && settings.flightProviders.length > 0
      ? settings.flightProviders
      : DEFAULT_FLIGHT_PROVIDERS;

  const flightBudgetLine = budgetLines.find((b) => b.categoryKey === 'flight');
  const flightBudgetVND = flightBudgetLine?.plannedVND ?? 14_000_000;

  const hasValidDates =
    /^\d{4}-\d{2}-\d{2}$/.test(departDate) && /^\d{4}-\d{2}-\d{2}$/.test(returnDate);

  const manualSummary = `Chặng: ${fromCode.toUpperCase()} ↔ ${toCode.toUpperCase()} | Đi: ${
    departDate ? formatDateVN(departDate) : '?'
  } · Về: ${returnDate ? formatDateVN(returnDate) : '?'} | ${adults} người lớn (khứ hồi)`;

  const urlParams = useMemo(
    () => ({
      from: (fromCode || 'SGN').trim().toUpperCase(),
      to: (toCode || 'CAN').trim().toUpperCase(),
      depart: departDate,
      return: returnDate,
      departYYMMDD: formatYYMMDD(departDate),
      returnYYMMDD: formatYYMMDD(returnDate),
      adults: String(Math.max(1, adults)),
    }),
    [adults, departDate, fromCode, returnDate, toCode]
  );

  const pinnedQuote = useMemo(
    () => flightQuotes.find((q) => q.pinned) ?? null,
    [flightQuotes]
  );

  // Build combined history per routeKey so separate quotes for the same flight also chart together
  const routeHistoryMap = useMemo(() => {
    const map = new Map<string, Array<{ value: number; timestamp: number; label?: string }>>();
    for (const q of flightQuotes) {
      const key = getFlightRouteKey(q);
      const list = map.get(key) ?? [];
      if (Array.isArray(q.priceHistory) && q.priceHistory.length > 0) {
        for (const pt of q.priceHistory) {
          list.push({
            value: pt.priceVND + (q.nightRoomExtraVND || 0),
            timestamp: pt.foundAt,
            label: pt.provider,
          });
        }
      } else {
        list.push({
          value: getFlightEffectivePrice(q),
          timestamp: q.foundAt,
          label: q.provider,
        });
      }
      map.set(key, list);
    }
    return map;
  }, [flightQuotes]);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(manualSummary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleProviderClick = (e: React.MouseEvent, url: string | null) => {
    setOfflineMsg(null);
    if (!isOnline) {
      e.preventDefault();
      setOfflineMsg('Cần mạng để mở trang này');
      return;
    }
    if (!hasValidDates || !url) {
      e.preventDefault();
      setOfflineMsg('Vui lòng nhập ngày đi/về hợp lệ và kiểm tra mẫu URL trong Cài đặt.');
    }
  };

  const openAddModal = () => {
    setEditing(null);
    setPriceUpdateOnly(false);
    setProvider(providers[0]?.name || 'Google Flights');
    setAirline('');
    setOutDep('');
    setOutArr('');
    setInDep('');
    setInArr('');
    setDirect(true);
    setBaggage(true);
    setPriceVND('');
    setNightExtraVND('0');
    setLink('');
    setNote('');
    setPinned(false);
    setModalOpen(true);
  };

  const openEditModal = (q: FlightQuote, updatePrice = false) => {
    setEditing(q);
    setPriceUpdateOnly(updatePrice);
    setProvider(q.provider);
    setAirline(q.airline);
    setOutDep(q.outboundDepartTime);
    setOutArr(q.outboundArriveTime);
    setInDep(q.inboundDepartTime);
    setInArr(q.inboundArriveTime);
    setDirect(q.direct);
    setBaggage(q.checkedBaggageIncluded);
    setPriceVND(String(q.priceVND));
    setNightExtraVND(String(q.nightRoomExtraVND || 0));
    setLink(q.link);
    setNote(q.note);
    setPinned(q.pinned);
    setModalOpen(true);
  };

  const handleSubmitQuote = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Math.round(Number(priceVND) || 0);
    if (numericPrice <= 0) return;

    const safeDepart = hasValidDates ? departDate : settings.startDate || '2027-11-24';
    const safeReturn = hasValidDates ? returnDate : addDaysISO(safeDepart, 4);
    const payload = {
      from: (fromCode || 'SGN').trim().toUpperCase(),
      to: (toCode || 'CAN').trim().toUpperCase(),
      departDate: safeDepart,
      returnDate: safeReturn,
      adults: Math.max(1, adults),
      provider: provider.trim() || 'Tự nhập',
      airline: airline.trim() || 'Chưa rõ hãng',
      outboundDepartTime: outDep.trim(),
      outboundArriveTime: outArr.trim(),
      inboundDepartTime: inDep.trim(),
      inboundArriveTime: inArr.trim(),
      direct,
      checkedBaggageIncluded: baggage,
      priceVND: numericPrice,
      nightRoomExtraVND: Math.max(0, Math.round(Number(nightExtraVND) || 0)),
      link: link.trim(),
      note: note.trim(),
      pinned,
    };

    if (editing) {
      onUpdateQuote(editing, payload, priceUpdateOnly || numericPrice !== editing.priceVND);
    } else {
      onAddQuote(payload);
    }
    setModalOpen(false);
  };

  const modalIsNightFlight = isNightFlight(outArr, inDep);

  return (
    <div className="space-y-4">
      {/* Search Form Card */}
      <LingnanCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#C8102E]">Module 11 · Tra cứu thủ công</p>
            <h2 className="font-serif-display text-xl font-bold text-[#1C1917] mt-0.5">
              Tra cứu vé máy bay (2 người lớn)
            </h2>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            disabled={!hasValidDates}
            className="min-h-[44px] px-4 rounded-xl bg-[#C8102E] hover:bg-[#A90D26] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Ghi giá tìm được</span>
          </button>
        </div>

        {rulesBlocked && (
          <div
            role="alert"
            className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3.5 text-xs text-[#991B1B] leading-relaxed"
          >
            Firestore trên dự án Firebase chưa cập nhật file <code className="font-mono">firestore.rules</code> mới
            cho mục Tra cứu (<code className="font-mono">flightQuotes</code>, <code className="font-mono">hotelQuotes</code>,{' '}
            <code className="font-mono">meta/seedLookup</code>). Vui lòng deploy lại <code className="font-mono">firestore.rules</code> trong Firebase Console để lưu và đồng bộ báo giá.
          </div>
        )}

        {/* Require startDate if missing */}
        {!settings.startDate && (
          <div
            role="alert"
            className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 space-y-2.5"
          >
            <p className="text-xs font-semibold text-[#B45309] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Chưa có ngày khởi hành (startDate). Vui lòng nhập ngày đi trước khi tra cứu.</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="date"
                value={quickStartInput}
                onChange={(e) => setQuickStartInput(e.target.value)}
                className="min-h-[40px] rounded-lg bg-white border border-[#E7E2D8] px-3 text-xs text-[#1C1917]"
              />
              <button
                type="button"
                onClick={() => {
                  if (/^\d{4}-\d{2}-\d{2}$/.test(quickStartInput)) {
                    onUpdateStartDate(quickStartInput);
                    setDepartDate(quickStartInput);
                    setReturnDate(addDaysISO(quickStartInput, 4));
                  }
                }}
                className="min-h-[40px] px-3 rounded-lg bg-[#C8102E] text-white text-xs font-semibold"
              >
                Lưu ngày khởi hành
              </button>
            </div>
          </div>
        )}

        {/* Search Parameters */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div>
            <label htmlFor="flt-from" className="block text-xs text-[#6B6560] mb-1">
              Nơi đi
            </label>
            <input
              id="flt-from"
              type="text"
              maxLength={10}
              value={fromCode}
              onChange={(e) => setFromCode(e.target.value.toUpperCase())}
              className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm font-semibold uppercase text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
            />
          </div>
          <div>
            <label htmlFor="flt-to" className="block text-xs text-[#6B6560] mb-1">
              Nơi đến
            </label>
            <input
              id="flt-to"
              type="text"
              maxLength={10}
              value={toCode}
              onChange={(e) => setToCode(e.target.value.toUpperCase())}
              className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm font-semibold uppercase text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
            />
          </div>
          <div>
            <label htmlFor="flt-dep" className="block text-xs text-[#6B6560] mb-1">
              Ngày đi
            </label>
            <input
              id="flt-dep"
              type="date"
              value={departDate}
              onChange={(e) => {
                const v = e.target.value;
                setDepartDate(v);
                if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
                  setReturnDate(addDaysISO(v, 4));
                }
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-2.5 text-xs sm:text-sm tabular-nums text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
            />
          </div>
          <div>
            <label htmlFor="flt-ret" className="block text-xs text-[#6B6560] mb-1">
              Ngày về (+4 đêm)
            </label>
            <input
              id="flt-ret"
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-2.5 text-xs sm:text-sm tabular-nums text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="flt-pax" className="block text-xs text-[#6B6560] mb-1">
              Số khách
            </label>
            <input
              id="flt-pax"
              type="number"
              min={1}
              max={10}
              value={adults}
              onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 2))}
              className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm tabular-nums text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
            />
          </div>
        </div>

        {/* Provider Launcher Bar */}
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1C1917]">
              Mở trang tìm kiếm (mẫu – hãy thử link)
            </span>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-[#C8102E] hover:underline flex items-center gap-1"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Sửa link trong Cài đặt</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {providers.map((p) => {
              const targetUrl =
                p.mode === 'prefill'
                  ? buildProviderUrl(p.urlTemplate, urlParams)
                  : buildProviderUrl(p.urlTemplate, {});

              return (
                <a
                  key={p.id}
                  href={isOnline && hasValidDates && targetUrl ? targetUrl : '#'}
                  target={isOnline && hasValidDates && targetUrl ? '_blank' : undefined}
                  rel={isOnline && hasValidDates && targetUrl ? 'noopener noreferrer' : undefined}
                  onClick={(e) => handleProviderClick(e, targetUrl)}
                  className="min-h-[48px] rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] px-3 py-2 flex items-center justify-between gap-2 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1C1917] truncate">{p.name}</p>
                    <p className="text-[11px] text-[#6B6560] truncate">
                      {p.mode === 'prefill' ? 'Điền sẵn · mẫu – hãy thử link' : 'Trang chủ · mẫu – hãy thử link'}
                    </p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-[#C8102E] shrink-0" />
                </a>
              );
            })}
          </div>

          {offlineMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
            >
              {offlineMsg}
            </div>
          )}
        </div>

        {/* Manual Entry Summary Box for Vietnam Airlines / VietJet */}
        <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#6B6560]">
              Tóm tắt để nhập tay (Vietnam Airlines / VietJet)
            </p>
            <p className="text-xs font-medium text-[#1C1917] mt-0.5 tabular-nums">{manualSummary}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="min-h-[40px] px-3 rounded-lg bg-white hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-semibold text-[#C8102E] flex items-center gap-1.5 shrink-0 transition"
          >
            {copiedSummary ? <Check className="w-3.5 h-3.5 text-[#15805B]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSummary ? 'Đã sao chép' : 'Sao chép'}</span>
          </button>
        </div>

        {/* Reference Note */}
        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs text-[#92400E] leading-relaxed">
          <strong>Ghi chú đường bay (chưa xác minh):</strong> {FLIGHT_REFERENCE_NOTE}
        </div>
      </LingnanCard>

      {confirmedMsg && (
        <div
          role="status"
          className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 text-xs text-[#15805B] flex flex-wrap items-center justify-between gap-2"
        >
          <span className="font-medium">{confirmedMsg}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="underline font-semibold"
            >
              Xem Đặt chỗ
            </button>
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="underline font-semibold"
            >
              Xem Tổng quan
            </button>
          </div>
        </div>
      )}

      {/* Pinned Highlight */}
      {pinnedQuote && (
        <LingnanCard className="p-4 border-[#D4A437] bg-[#FFFDF7] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309]">
              <Pin className="w-3.5 h-3.5" />
              <span>Đang cân nhắc · Phương án đã ghim</span>
            </span>
            <span className="text-[11px] font-medium text-[#6B6560]">tự nhập – chưa xác minh</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-base font-bold text-[#1C1917]">
              {pinnedQuote.airline} ({pinnedQuote.provider})
            </p>
            <p className="text-lg font-bold tabular-nums text-[#C8102E]">
              {formatVND(getFlightEffectivePrice(pinnedQuote))}
            </p>
          </div>
        </LingnanCard>
      )}

      {/* Quote List (sorted by effective price) */}
      <LingnanCard className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
              Danh sách giá vé đã ghi ({flightQuotes.length})
            </h3>
            <p className="text-xs text-[#6B6560] tabular-nums">
              Sắp xếp theo tổng chi phí tăng dần · Ngân sách vé bay hiện tại:{' '}
              <strong className="text-[#1C1917]">{formatCompactVND(flightBudgetVND)}</strong>
            </p>
          </div>
        </div>

        {flightQuotes.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <Plane className="w-8 h-8 text-[#C8102E]/60 mx-auto" />
            <p className="text-sm text-[#6B6560]">
              Chưa có báo giá vé nào. Mở Google Flights / Skyscanner ở trên rồi bấm &ldquo;Ghi giá tìm được&rdquo;.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {flightQuotes.map((q) => {
              const nightWarn = isNightFlight(q.outboundArriveTime, q.inboundDepartTime);
              const effectiveTotal = getFlightEffectivePrice(q);
              const budgetDiff = effectiveTotal - flightBudgetVND;
              const historyPoints = routeHistoryMap.get(getFlightRouteKey(q)) ?? [];
              const showHist = expandedHistoryId === q.id;
              const validLink = buildProviderUrl(q.link, {});

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    q.pinned
                      ? 'bg-[#FFFDF7] border-[#D4A437]'
                      : 'bg-[#FAF8F5] border-[#E7E2D8]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-semibold text-[#C8102E]">{q.provider}</span>
                        <span className="text-[#6B6560]">·</span>
                        <span className="px-2 py-0.5 rounded-md bg-[#F3EFE6] text-[#6B6560] font-medium">
                          tự nhập – chưa xác minh
                        </span>
                        {q.pinned && (
                          <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#B45309] font-semibold">
                            Đang cân nhắc
                          </span>
                        )}
                      </div>
                      <h4 className="text-base font-bold text-[#1C1917]">
                        {q.airline} · {q.from} ↔ {q.to}
                      </h4>
                      <p className="text-xs text-[#6B6560] tabular-nums">
                        Đi {formatDateVN(q.departDate)} ({q.outboundDepartTime || '?'} →{' '}
                        {q.outboundArriveTime || '?'}) · Về {formatDateVN(q.returnDate)} (
                        {q.inboundDepartTime || '?'} → {q.inboundArriveTime || '?'})
                      </p>
                      <p className="text-xs text-[#6B6560]">
                        {q.direct ? 'Bay thẳng' : 'Nối chuyến'} ·{' '}
                        {q.checkedBaggageIncluded ? 'Đã gồm hành lý ký gửi' : 'Chưa gồm hành lý ký gửi'} · Ghi lúc{' '}
                        {formatDateTimeVN(q.foundAt)}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-lg font-bold tabular-nums text-[#1C1917]">
                        {formatVND(effectiveTotal)}
                      </p>
                      {q.nightRoomExtraVND > 0 && (
                        <p className="text-[11px] text-[#6B6560] tabular-nums">
                          Vé {formatCompactVND(q.priceVND)} + giữ phòng {formatCompactVND(q.nightRoomExtraVND)}
                        </p>
                      )}
                      <p
                        className={`text-xs font-semibold tabular-nums mt-0.5 ${
                          budgetDiff <= 0 ? 'text-[#15805B]' : 'text-[#C8102E]'
                        }`}
                      >
                        {budgetDiff <= 0
                          ? `Rẻ hơn ngân sách ${formatCompactVND(Math.abs(budgetDiff))}`
                          : `Vượt ngân sách +${formatCompactVND(budgetDiff)}`}
                      </p>
                    </div>
                  </div>

                  {nightWarn && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 text-xs text-[#B45309] font-medium flex items-center gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Chuyến đêm: cần xin nhận phòng sớm / giữ phòng thêm</span>
                    </div>
                  )}

                  {q.note && <p className="text-xs text-[#6B6560]">{q.note}</p>}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onConfirmQuote(q);
                        setConfirmedMsg(
                          `Đã chốt phương án "${q.airline}" (${formatCompactVND(effectiveTotal)}) vào Đặt chỗ & Ngân sách.`
                        );
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#15805B] hover:bg-[#11694B] text-white text-xs font-semibold transition"
                    >
                      Chốt phương án này
                    </button>

                    <button
                      type="button"
                      onClick={() => onPinQuote(q)}
                      className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center gap-1.5 transition"
                    >
                      {q.pinned ? <PinOff className="w-3.5 h-3.5 text-[#B45309]" /> : <Pin className="w-3.5 h-3.5 text-[#C8102E]" />}
                      <span>{q.pinned ? 'Bỏ ghim' : 'Ghim'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(q, true)}
                      className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center gap-1.5 transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Cập nhật giá</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedHistoryId(showHist ? null : q.id)}
                      className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center gap-1.5 transition"
                    >
                      <History className="w-3.5 h-3.5 text-[#C8102E]" />
                      <span>Lịch sử giá ({historyPoints.length})</span>
                    </button>

                    {validLink && (
                      <a
                        href={isOnline ? validLink : '#'}
                        target={isOnline ? '_blank' : undefined}
                        rel={isOnline ? 'noopener noreferrer' : undefined}
                        onClick={(e) => {
                          if (!isOnline) {
                            e.preventDefault();
                            setOfflineMsg('Cần mạng để mở trang này');
                          }
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#C8102E] flex items-center gap-1 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Mở link</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteQuote(q)}
                      aria-label="Xóa quote vé"
                      className="min-w-[40px] min-h-[40px] rounded-xl text-[#6B6560] hover:text-[#C8102E] flex items-center justify-center ml-auto transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {showHist && (
                    <div className="rounded-xl bg-white border border-[#E7E2D8] p-3 space-y-2">
                      <p className="text-xs font-semibold text-[#1C1917]">
                        Lịch sử giá chuyến {q.airline} ({q.outboundDepartTime || '?'} / {q.inboundDepartTime || '?'})
                      </p>
                      <MiniPriceChart
                        points={historyPoints}
                        formatValue={(v) => formatCompactVND(v)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </LingnanCard>

      {/* Quick Record / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <LingnanCard className="w-full sm:max-w-lg rounded-b-none sm:rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
                  {editing
                    ? priceUpdateOnly
                      ? 'Cập nhật giá vé (lưu lịch sử)'
                      : 'Sửa báo giá vé'
                    : 'Ghi giá vé tìm được'}
                </h3>
                <p className="text-[11px] text-[#6B6560]">Dữ liệu tự nhập – chưa xác minh</p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F3EFE6] text-[#1C1917] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitQuote} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="fq-prov" className="block text-xs text-[#6B6560] mb-1">
                    Nhà cung cấp *
                  </label>
                  <input
                    id="fq-prov"
                    type="text"
                    required
                    maxLength={80}
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    placeholder="Google Flights / Skyscanner..."
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
                <div>
                  <label htmlFor="fq-air" className="block text-xs text-[#6B6560] mb-1">
                    Hãng hàng không *
                  </label>
                  <input
                    id="fq-air"
                    type="text"
                    required
                    maxLength={80}
                    value={airline}
                    onChange={(e) => setAirline(e.target.value)}
                    placeholder="Vietnam Airlines / VietJet / CZ"
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label htmlFor="fq-odep" className="block text-xs text-[#6B6560] mb-1">
                    Giờ đi (chiều đi)
                  </label>
                  <input
                    id="fq-odep"
                    type="time"
                    value={outDep}
                    onChange={(e) => setOutDep(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-2 text-sm text-[#1C1917]"
                  />
                </div>
                <div>
                  <label htmlFor="fq-oarr" className="block text-xs text-[#6B6560] mb-1">
                    Giờ đến (chiều đi)
                  </label>
                  <input
                    id="fq-oarr"
                    type="time"
                    value={outArr}
                    onChange={(e) => setOutArr(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-2 text-sm text-[#1C1917]"
                  />
                </div>
                <div>
                  <label htmlFor="fq-idep" className="block text-xs text-[#6B6560] mb-1">
                    Giờ đi (chiều về)
                  </label>
                  <input
                    id="fq-idep"
                    type="time"
                    value={inDep}
                    onChange={(e) => setInDep(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-2 text-sm text-[#1C1917]"
                  />
                </div>
                <div>
                  <label htmlFor="fq-iarr" className="block text-xs text-[#6B6560] mb-1">
                    Giờ đến (chiều về)
                  </label>
                  <input
                    id="fq-iarr"
                    type="time"
                    value={inArr}
                    onChange={(e) => setInArr(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-2 text-sm text-[#1C1917]"
                  />
                </div>
              </div>

              {modalIsNightFlight && (
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 space-y-2">
                  <p className="text-xs font-semibold text-[#B45309] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Chuyến đêm: cần xin nhận phòng sớm / giữ phòng thêm</span>
                  </p>
                  <div>
                    <label htmlFor="fq-extra" className="block text-xs text-[#92400E] mb-1">
                      Chi phí nhận phòng sớm / giữ phòng thêm (VND, tùy chọn)
                    </label>
                    <input
                      id="fq-extra"
                      type="number"
                      min={0}
                      step={50000}
                      value={nightExtraVND}
                      onChange={(e) => setNightExtraVND(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg bg-white border border-[#FDE68A] px-3 text-sm tabular-nums text-[#1C1917]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={direct}
                    onChange={(e) => setDirect(e.target.checked)}
                    className="w-4 h-4 accent-[#15805B]"
                  />
                  <span>Bay thẳng</span>
                </label>
                <label className="min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={baggage}
                    onChange={(e) => setBaggage(e.target.checked)}
                    className="w-4 h-4 accent-[#15805B]"
                  />
                  <span>Đã gồm hành lý ký gửi</span>
                </label>
              </div>

              <div>
                <label htmlFor="fq-price" className="block text-xs text-[#6B6560] mb-1">
                  Tổng giá vé cho {adults} người (VND) *
                </label>
                <input
                  id="fq-price"
                  type="number"
                  required
                  min={1000}
                  step={10000}
                  value={priceVND}
                  onChange={(e) => setPriceVND(e.target.value)}
                  placeholder="Ví dụ: 13200000"
                  className="w-full min-h-[48px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3.5 text-base font-semibold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div>
                <label htmlFor="fq-link" className="block text-xs text-[#6B6560] mb-1">
                  Link tham khảo (tùy chọn)
                </label>
                <input
                  id="fq-link"
                  type="url"
                  maxLength={400}
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917]"
                />
              </div>

              <div>
                <label htmlFor="fq-note" className="block text-xs text-[#6B6560] mb-1">
                  Ghi chú (tùy chọn)
                </label>
                <input
                  id="fq-note"
                  type="text"
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ví dụ: Đã bao gồm 20kg ký gửi"
                  className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917]"
                />
              </div>

              <label className="min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="w-4 h-4 accent-[#C8102E]"
                />
                <span>Ghim làm phương án &ldquo;Đang cân nhắc&rdquo;</span>
              </label>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white font-semibold text-sm transition"
              >
                {editing ? 'Lưu cập nhật & ghi lịch sử' : 'Lưu báo giá vé'}
              </button>
            </form>
          </LingnanCard>
        </div>
      )}
    </div>
  );
};
