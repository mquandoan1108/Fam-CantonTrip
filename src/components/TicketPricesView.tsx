import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  PencilLine,
  Plane,
  RefreshCw,
  TrendingDown,
} from 'lucide-react';
import { ThaiKanokCard } from './BangkokMotifs';
import {
  computeDelta,
  computeRoundTripSummary,
  FARE_CAP_VND,
  FARE_LEGS,
  FARE_TARGET_VND,
  fetchLegFareFromApi,
  formatDateDDMMYYYY,
  formatFareVND,
  formatPercentVN,
  formatShortDateDDMM,
  getHistoryForLegDate,
  getLowestRecord,
  getPreviousRecordBeforeToday,
  getTodayLocalISO,
  getTodayRecord,
  isSafeHttpUrl,
  isValidIsoDate,
  loadFareRecords,
  loadSelectedDates,
  parseManualVndInput,
  saveSelectedDates,
  upsertFareRecord,
  type DailyFareRecord,
  type FareLegId,
  type FareLegMeta,
  type FareRecordMap,
  type SelectedFareDates,
} from '../lib/ticketPriceTracker';

interface LegRuntimeState {
  loading: boolean;
  error: string | null;
}

const FareHistorySparkChart: React.FC<{ history: DailyFareRecord[] }> = ({
  history,
}) => {
  const validPoints = history.filter(
    (item): item is DailyFareRecord & { priceVnd: number } =>
      item.priceVnd !== null
  );

  if (validPoints.length === 0) {
    return (
      <div className="rounded-xl bg-[#162238] border border-[#24324A] px-3 py-4 text-center">
        <p className="text-xs text-[#94A3B8]">
          Chưa có lịch sử giá cho chặng và ngày bay này.
        </p>
      </div>
    );
  }

  const values = validPoints.map((p) => p.priceVnd);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal;

  const width = 300;
  const height = 84;
  const padX = 18;
  const padTop = 14;
  const padBottom = 22;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const coords = validPoints.map((pt, idx) => {
    const x =
      validPoints.length === 1
        ? width / 2
        : padX + (idx / (validPoints.length - 1)) * innerW;
    const y =
      span === 0
        ? padTop + innerH / 2
        : padTop + (1 - (pt.priceVnd - minVal) / span) * innerH;
    return { x, y, pt };
  });

  const pathD = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const first = coords[0];
  const last = coords[coords.length - 1];

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[84px] rounded-xl bg-[#162238] border border-[#24324A]"
        role="img"
        aria-label="Biểu đồ lịch sử giá vé"
      >
        <line
          x1={padX}
          y1={padTop + innerH / 2}
          x2={width - padX}
          y2={padTop + innerH / 2}
          stroke="#24324A"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        {coords.length >= 2 && (
          <path
            d={pathD}
            fill="none"
            stroke="#D4A437"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {coords.map((c, idx) => (
          <circle
            key={`${c.pt.recordedDate}_${idx}`}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4.2 : 3}
            fill={idx === coords.length - 1 ? '#D4A437' : '#111B2E'}
            stroke="#D4A437"
            strokeWidth="1.8"
          />
        ))}
        <text
          x={first.x}
          y={height - 6}
          textAnchor={coords.length === 1 ? 'middle' : 'start'}
          fill="#94A3B8"
          fontSize="10"
        >
          {formatShortDateDDMM(first.pt.recordedDate)}
        </text>
        {coords.length >= 2 && (
          <text
            x={last.x}
            y={height - 6}
            textAnchor="end"
            fill="#F8FAFC"
            fontSize="10"
          >
            {formatShortDateDDMM(last.pt.recordedDate)}
          </text>
        )}
      </svg>

      {validPoints.length > 0 && (
        <ul className="space-y-1 max-h-24 overflow-y-auto text-[11px] tabular-nums pr-0.5">
          {[...validPoints].reverse().map((pt) => (
            <li
              key={pt.recordedDate}
              className="flex items-center justify-between gap-2 text-[#94A3B8]"
            >
              <span className="truncate">
                {formatDateDDMMYYYY(pt.recordedDate)}
                {pt.manual ? ' · nhập tay' : pt.airline ? ` · ${pt.airline}` : ''}
              </span>
              <span className="font-semibold text-[#F8FAFC] shrink-0">
                {formatFareVND(pt.priceVnd)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const TicketPricesView: React.FC = () => {
  const todayIso = useMemo(() => getTodayLocalISO(), []);
  const [dates, setDates] = useState<SelectedFareDates>(() => loadSelectedDates());
  const [records, setRecords] = useState<FareRecordMap>(() => loadFareRecords());
  const [runtime, setRuntime] = useState<Record<FareLegId, LegRuntimeState>>({
    'SGN-BKK': { loading: false, error: null },
    'BKK-SGN': { loading: false, error: null },
  });

  const [manualInputs, setManualInputs] = useState<Record<FareLegId, string>>({
    'SGN-BKK': '',
    'BKK-SGN': '',
  });
  const [manualAirlines, setManualAirlines] = useState<Record<FareLegId, string>>({
    'SGN-BKK': '',
    'BKK-SGN': '',
  });
  const [manualErrors, setManualErrors] = useState<Record<FareLegId, string | null>>({
    'SGN-BKK': null,
    'BKK-SGN': null,
  });

  const fetchedKeysRef = useRef<Set<string>>(new Set());

  const fetchLegPrice = useCallback(
    async (legMeta: FareLegMeta, flightDate: string) => {
      if (!isValidIsoDate(flightDate)) return;

      setRuntime((prev) => ({
        ...prev,
        [legMeta.id]: { loading: true, error: null },
      }));

      try {
        const res = await fetchLegFareFromApi({
          from: legMeta.from,
          to: legMeta.to,
          date: flightDate,
        });

        const safeUrl = isSafeHttpUrl(res.source_url) ? res.source_url.trim() : null;
        const acceptedPrice =
          res.price_vnd !== null && safeUrl !== null ? res.price_vnd : null;

        const nextRecord: DailyFareRecord = {
          leg: legMeta.id,
          flightDate,
          recordedDate: todayIso,
          priceVnd: acceptedPrice,
          airline: acceptedPrice !== null ? res.airline : null,
          sourceUrl: acceptedPrice !== null ? safeUrl : null,
          manual: false,
          updatedAt: Date.now(),
        };

        setRecords((prev) => upsertFareRecord(prev, nextRecord));
        setRuntime((prev) => ({
          ...prev,
          [legMeta.id]: { loading: false, error: null },
        }));
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể tra cứu giá vé. Vui lòng thử lại hoặc nhập tay.';
        setRuntime((prev) => ({
          ...prev,
          [legMeta.id]: { loading: false, error: message },
        }));
      }
    },
    [todayIso]
  );

  // Auto-fetch on tab open (and when date changes if no manual entry exists today)
  useEffect(() => {
    for (const legMeta of FARE_LEGS) {
      const flightDate = dates[legMeta.id];
      const runKey = `${legMeta.id}|${flightDate}|${todayIso}`;
      if (fetchedKeysRef.current.has(runKey)) continue;

      const existingToday = getTodayRecord(records, legMeta.id, flightDate, todayIso);
      fetchedKeysRef.current.add(runKey);

      // Preserve user's manual entry for today on passive reopen; manual button still refreshes.
      if (existingToday?.manual && existingToday.priceVnd !== null) {
        continue;
      }

      void fetchLegPrice(legMeta, flightDate);
    }
  }, [dates, fetchLegPrice, records, todayIso]);

  const handleRefreshAll = () => {
    for (const legMeta of FARE_LEGS) {
      const flightDate = dates[legMeta.id];
      void fetchLegPrice(legMeta, flightDate);
    }
  };

  const handleDateChange = (legId: FareLegId, newDate: string) => {
    if (!newDate) return;
    setDates((prev) => {
      const next: SelectedFareDates = { ...prev, [legId]: newDate };
      saveSelectedDates(next);
      return next;
    });
    setManualErrors((prev) => ({ ...prev, [legId]: null }));
  };

  const handleSaveManual = (e: React.FormEvent, legId: FareLegId) => {
    e.preventDefault();
    const parsedPrice = parseManualVndInput(manualInputs[legId]);
    if (parsedPrice === null) {
      setManualErrors((prev) => ({
        ...prev,
        [legId]: 'Vui lòng nhập số tiền VND hợp lệ (lớn hơn 0).',
      }));
      return;
    }

    const flightDate = dates[legId];
    const airlineTrimmed = manualAirlines[legId].trim();
    const newRecord: DailyFareRecord = {
      leg: legId,
      flightDate,
      recordedDate: todayIso,
      priceVnd: parsedPrice,
      airline: airlineTrimmed.length > 0 ? airlineTrimmed : null,
      sourceUrl: null,
      manual: true,
      updatedAt: Date.now(),
    };

    setRecords((prev) => upsertFareRecord(prev, newRecord));
    setManualInputs((prev) => ({ ...prev, [legId]: '' }));
    setManualAirlines((prev) => ({ ...prev, [legId]: '' }));
    setManualErrors((prev) => ({ ...prev, [legId]: null }));
    setRuntime((prev) => ({
      ...prev,
      [legId]: { loading: false, error: null },
    }));
  };

  const outboundToday = getTodayRecord(
    records,
    'SGN-BKK',
    dates['SGN-BKK'],
    todayIso
  );
  const inboundToday = getTodayRecord(
    records,
    'BKK-SGN',
    dates['BKK-SGN'],
    todayIso
  );

  const summary = computeRoundTripSummary(
    outboundToday?.priceVnd ?? null,
    inboundToday?.priceVnd ?? null
  );

  const isAnyLoading =
    runtime['SGN-BKK'].loading || runtime['BKK-SGN'].loading;

  const summaryTone =
    summary.status === 'ok'
      ? {
          card: 'border-[#2BA68A]/55 bg-[#2BA68A]/10',
          amount: 'text-[#2BA68A]',
          badge: 'bg-[#2BA68A]/20 text-[#2BA68A] border-[#2BA68A]/40',
          label: 'Trong mục tiêu',
        }
      : summary.status === 'warn'
        ? {
            card: 'border-[#FBBF24]/55 bg-[#FBBF24]/10',
            amount: 'text-[#FBBF24]',
            badge: 'bg-[#FBBF24]/20 text-[#FBBF24] border-[#FBBF24]/40',
            label: 'Trong trần ngân sách',
          }
        : summary.status === 'over'
          ? {
              card: 'border-[#F87171]/60 bg-[#F87171]/10',
              amount: 'text-[#F87171]',
              badge: 'bg-[#F87171]/20 text-[#F87171] border-[#F87171]/40',
              label: 'Vượt trần',
            }
          : {
              card: 'border-[#24324A] bg-[#111B2E]',
              amount: 'text-[#94A3B8]',
              badge: 'bg-[#162238] text-[#94A3B8] border-[#24324A]',
              label: 'Chưa đủ dữ liệu',
            };

  return (
    <div className="space-y-4">
      {/* Header & Refresh Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-xl sm:text-2xl font-bold text-[#F8FAFC]">
            Giá vé hôm nay
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5 tabular-nums">
            Hôm nay {formatDateDDMMYYYY(todayIso)} · Phổ thông 1 chiều/người · 2 người khứ hồi
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={isAnyLoading}
          className="min-h-[44px] px-4 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] disabled:opacity-60 text-[#0B1220] text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
        >
          {isAnyLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          <span>Cập nhật giá</span>
        </button>
      </div>

      {/* Round-Trip Summary Row (2 people) */}
      <ThaiKanokCard className={`p-4 border ${summaryTone.card}`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">
                Tổng khứ hồi 2 người (đi + về) × 2
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${summaryTone.badge}`}
              >
                {summaryTone.label}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] tabular-nums">
              Mục tiêu: <strong className="text-[#2BA68A]">{formatFareVND(FARE_TARGET_VND)}</strong> · Trần:{' '}
              <strong className="text-[#FBBF24]">{formatFareVND(FARE_CAP_VND)}</strong>
            </p>
          </div>

          <div className="sm:text-right">
            {summary.totalVnd !== null ? (
              <>
                <p className={`text-2xl font-bold tabular-nums ${summaryTone.amount}`}>
                  {formatFareVND(summary.totalVnd)}
                </p>
                <p className="text-[11px] text-[#94A3B8] tabular-nums">
                  {summary.status === 'ok'
                    ? `Thấp hơn mục tiêu ${formatFareVND(Math.abs(summary.diffFromTargetVnd ?? 0))}`
                    : summary.status === 'warn'
                      ? `Vượt mục tiêu ${formatFareVND(summary.diffFromTargetVnd ?? 0)} · còn dưới trần ${formatFareVND(Math.abs(summary.diffFromCapVnd ?? 0))}`
                      : `Vượt trần ${formatFareVND(summary.diffFromCapVnd ?? 0)}`}
                </p>
              </>
            ) : (
              <p className="text-sm font-medium text-[#94A3B8]">
                Cần có giá cả 2 chặng để tính tổng.
              </p>
            )}
          </div>
        </div>
      </ThaiKanokCard>

      {/* Two Leg Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {FARE_LEGS.map((legMeta) => {
          const flightDate = dates[legMeta.id];
          const todayRecord = getTodayRecord(records, legMeta.id, flightDate, todayIso);
          const prevRecord = getPreviousRecordBeforeToday(
            records,
            legMeta.id,
            flightDate,
            todayIso
          );
          const lowestRecord = getLowestRecord(records, legMeta.id, flightDate);
          const history = getHistoryForLegDate(records, legMeta.id, flightDate);
          const delta = computeDelta(todayRecord?.priceVnd ?? null, prevRecord);
          const state = runtime[legMeta.id];

          return (
            <ThaiKanokCard
              key={legMeta.id}
              className="p-4 bg-[#111B2E] border border-[#24324A] space-y-4"
            >
              {/* Card Header + Editable Date */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#D4A437]/15 border border-[#D4A437]/40 flex items-center justify-center shrink-0">
                    <Plane
                      className={`w-5 h-5 text-[#D4A437] ${
                        legMeta.id === 'BKK-SGN' ? '-scale-x-100' : ''
                      }`}
                    />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                      {legMeta.title}
                    </p>
                    <h3 className="text-lg font-bold text-[#F8FAFC]">
                      {legMeta.routeLabel}
                    </h3>
                  </div>
                </div>

                <label className="block">
                  <span className="sr-only">Ngày bay {legMeta.routeLabel}</span>
                  <input
                    type="date"
                    value={flightDate}
                    onChange={(e) => handleDateChange(legMeta.id, e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl bg-[#162238] border border-[#24324A] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] tabular-nums"
                  />
                </label>
              </div>

              {/* Error Banner */}
              {state.error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#F87171]/45 bg-[#F87171]/10 px-3 py-2.5 flex items-start gap-2 text-xs text-[#F87171]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{state.error}</span>
                </div>
              )}

              {/* Current Price Display */}
              <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#94A3B8]">
                    Giá ngày {formatDateDDMMYYYY(flightDate)}
                  </span>
                  <div className="flex items-center gap-2">
                    {todayRecord?.manual && todayRecord.priceVnd !== null && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#D4A437]/15 text-[#D4A437] border border-[#D4A437]/40 inline-flex items-center gap-1">
                        <PencilLine className="w-3 h-3" />
                        nhập tay
                      </span>
                    )}
                    {state.loading && (
                      <span className="text-[11px] text-[#D4A437] inline-flex items-center gap-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Đang tìm giá...
                      </span>
                    )}
                  </div>
                </div>

                {todayRecord?.priceVnd !== null && todayRecord?.priceVnd !== undefined ? (
                  <>
                    <p className="text-2xl font-bold text-[#F8FAFC] tabular-nums">
                      {formatFareVND(todayRecord.priceVnd)}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {todayRecord.airline && (
                        <span className="text-[#F8FAFC] font-medium">
                          Hãng: {todayRecord.airline}
                        </span>
                      )}
                      {todayRecord.sourceUrl && isSafeHttpUrl(todayRecord.sourceUrl) && (
                        <a
                          href={todayRecord.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#D4A437] hover:underline font-medium min-h-[28px]"
                        >
                          <span>Nguồn giá</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-base font-semibold text-[#94A3B8]">
                    {state.loading ? 'Đang tra cứu giá vé...' : 'Chưa tìm thấy giá'}
                  </p>
                )}

                {/* Delta vs previous record strictly before today */}
                {delta && (
                  <div className="pt-1.5 border-t border-[#24324A] flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span
                      className={`font-bold ${
                        delta.direction === 'up'
                          ? 'text-[#F87171]'
                          : delta.direction === 'down'
                            ? 'text-[#2BA68A]'
                            : 'text-[#94A3B8]'
                      }`}
                    >
                      {delta.direction === 'up'
                        ? '▲'
                        : delta.direction === 'down'
                          ? '▼'
                          : '–'}{' '}
                      {delta.direction === 'flat'
                        ? '0 ₫ (0,0%)'
                        : `${delta.diffVnd > 0 ? '+' : '-'}${formatFareVND(
                            Math.abs(delta.diffVnd)
                          )} (${delta.diffVnd > 0 ? '+' : '-'}${formatPercentVN(
                            delta.percent
                          )})`}
                    </span>
                    <span className="text-[#94A3B8]">
                      so với {formatDateDDMMYYYY(delta.comparedToDate)}
                    </span>
                  </div>
                )}
              </div>

              {/* Lowest Recorded Ever */}
              <div className="flex items-center justify-between gap-2 text-xs px-1 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                  <TrendingDown className="w-4 h-4 text-[#2BA68A]" />
                  Thấp nhất từng ghi
                </span>
                {lowestRecord && lowestRecord.priceVnd !== null ? (
                  <span className="font-semibold text-[#2BA68A]">
                    {formatFareVND(lowestRecord.priceVnd)}{' '}
                    <span className="text-[#94A3B8] font-normal">
                      ({formatDateDDMMYYYY(lowestRecord.recordedDate)})
                    </span>
                  </span>
                ) : (
                  <span className="text-[#94A3B8]">Chưa có dữ liệu</span>
                )}
              </div>

              {/* Mini SVG Price History Chart */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#94A3B8]">
                  Lịch sử giá ({history.length} ngày)
                </p>
                <FareHistorySparkChart history={history} />
              </div>

              {/* Manual Price Entry Form */}
              <form
                onSubmit={(e) => handleSaveManual(e, legMeta.id)}
                className="pt-3 border-t border-[#24324A] space-y-2.5"
              >
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  Nhập giá tay cho hôm nay
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={manualInputs[legMeta.id]}
                    onChange={(e) => {
                      setManualInputs((prev) => ({
                        ...prev,
                        [legMeta.id]: e.target.value,
                      }));
                      if (manualErrors[legMeta.id]) {
                        setManualErrors((prev) => ({ ...prev, [legMeta.id]: null }));
                      }
                    }}
                    placeholder="VD: 2.350.000"
                    aria-label={`Giá tay ${legMeta.routeLabel} (VND)`}
                    className="min-h-[44px] px-3 rounded-xl bg-[#162238] border border-[#24324A] text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/70 focus:outline-none focus:border-[#D4A437] tabular-nums"
                  />
                  <input
                    type="text"
                    value={manualAirlines[legMeta.id]}
                    onChange={(e) =>
                      setManualAirlines((prev) => ({
                        ...prev,
                        [legMeta.id]: e.target.value,
                      }))
                    }
                    placeholder="Hãng bay (không bắt buộc)"
                    aria-label={`Hãng bay ${legMeta.routeLabel}`}
                    className="min-h-[44px] px-3 rounded-xl bg-[#162238] border border-[#24324A] text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/70 focus:outline-none focus:border-[#D4A437]"
                  />
                </div>
                {manualErrors[legMeta.id] && (
                  <p className="text-xs text-[#F87171]">{manualErrors[legMeta.id]}</p>
                )}
                <button
                  type="submit"
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#162238] hover:bg-[#24324A] border border-[#D4A437]/50 text-[#D4A437] text-sm font-semibold transition"
                >
                  Lưu giá tay ({legMeta.routeLabel})
                </button>
              </form>
            </ThaiKanokCard>
          );
        })}
      </div>
    </div>
  );
};
