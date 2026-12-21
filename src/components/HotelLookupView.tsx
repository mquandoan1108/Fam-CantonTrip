import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  History,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import {
  addDaysISO,
  formatTHB,
  formatCompactVND,
  formatDateTimeVN,
  formatDateVN,
  formatVND,
} from '../lib/formatters';
import { buildProviderUrl, calcHotelTotalVND } from '../lib/lookupHelpers';
import { DEFAULT_HOTEL_PROVIDERS } from '../lib/seedData';
import type {
  BudgetLine,
  HotelQuote,
  ModuleId,
  TripSettings,
} from '../types/trip';
import { ThaiKanokCard } from './BangkokMotifs';
import { MiniPriceChart } from './MiniPriceChart';

interface HotelLookupViewProps {
  settings: TripSettings;
  budgetLines: BudgetLine[];
  hotelQuotes: HotelQuote[];
  isOnline: boolean;
  rulesBlocked?: boolean;
  onUpdateStartDate: (newStartDate: string) => void;
  onAddHotel: (
    data: Omit<HotelQuote, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt' | 'priceHistory' | 'foundAt'>,
    fxRate: number
  ) => void;
  onUpdateHotel: (
    hotel: HotelQuote,
    patch: Partial<Omit<HotelQuote, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>>,
    fxRate: number,
    appendPricePoint?: boolean
  ) => void;
  onDeleteHotel: (hotel: HotelQuote) => void;
  onConfirmHotel: (
    hotel: HotelQuote,
    checkinDate: string,
    checkoutDate: string,
    totalVND: number
  ) => void;
  onNavigate: (module: ModuleId) => void;
}

function diffDays(checkin: string, checkout: string): number {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(checkin);
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(checkout);
  if (!m1 || !m2) return 4;
  const d1 = new Date(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
  const d2 = new Date(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
  const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, Math.min(30, diff || 4));
}

export const HotelLookupView: React.FC<HotelLookupViewProps> = ({
  settings,
  budgetLines,
  hotelQuotes,
  isOnline,
  rulesBlocked = false,
  onUpdateStartDate,
  onAddHotel,
  onUpdateHotel,
  onDeleteHotel,
  onConfirmHotel,
  onNavigate,
}) => {
  const [city, setCity] = useState('Bangkok');
  const [checkin, setCheckin] = useState(settings.startDate || '');
  const [checkout, setCheckout] = useState(
    settings.startDate ? addDaysISO(settings.startDate, settings.durationNights ?? 2) : ''
  );
  const [adults, setAdults] = useState(2);
  const [quickStartInput, setQuickStartInput] = useState(settings.startDate || '');

  const [offlineMsg, setOfflineMsg] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [confirmedMsg, setConfirmedMsg] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareWarning, setCompareWarning] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Add / Edit / Update Price Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HotelQuote | null>(null);
  const [appendPriceMode, setAppendPriceMode] = useState(false);

  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [distanceKm, setDistanceKm] = useState('0.5');
  const [pricePerNightTHB, setPricePerNightTHB] = useState('');
  const [nights, setNights] = useState('4');
  const [rating, setRating] = useState('');
  const [ratingSource, setRatingSource] = useState('Trip.com');
  const [reviewCount, setReviewCount] = useState('0');
  const [platform, setPlatform] = useState('Trip.com');
  const [cancellationPolicy, setCancellationPolicy] = useState('');
  const [breakfastIncluded, setBreakfastIncluded] = useState(false);
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');

  const providers =
    settings.hotelProviders && settings.hotelProviders.length > 0
      ? settings.hotelProviders
      : DEFAULT_HOTEL_PROVIDERS;

  const hotelBudgetLine = budgetLines.find((b) => b.categoryKey === 'hotel');
  const hotelBudgetVND = hotelBudgetLine?.plannedVND ?? 5_800_000;
  const fxRate = settings.fxThbVnd || 3600;
  const computedNights = diffDays(checkin, checkout);

  const hasValidDates =
    /^\d{4}-\d{2}-\d{2}$/.test(checkin) && /^\d{4}-\d{2}-\d{2}$/.test(checkout);

  const manualSummary = `${city || 'Bangkok'} | Nhận phòng: ${
    checkin ? formatDateVN(checkin) : '?'
  } · Trả phòng: ${checkout ? formatDateVN(checkout) : '?'} (${computedNights} đêm) | ${adults} người lớn, 1 phòng`;

  const urlParams = useMemo(
    () => ({
      city: encodeURIComponent(city || 'Bangkok'),
      checkin,
      checkout,
      adults: String(Math.max(1, adults)),
    }),
    [adults, checkin, checkout, city]
  );

  const comparedHotels = useMemo(
    () =>
      compareIds
        .map((id) => hotelQuotes.find((h) => h.id === id))
        .filter((h): h is HotelQuote => Boolean(h)),
    [compareIds, hotelQuotes]
  );

  const toggleCompare = (id: string) => {
    setCompareWarning(null);
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) {
        setCompareWarning('Chỉ chọn tối đa 3 khách sạn để so sánh cạnh nhau.');
        return prev;
      }
      return [...prev, id];
    });
  };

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
      setOfflineMsg('Vui lòng nhập ngày nhận/trả phòng hợp lệ và kiểm tra mẫu URL trong Cài đặt.');
    }
  };

  const openAddModal = () => {
    setEditing(null);
    setAppendPriceMode(false);
    setName('');
    setArea('');
    setDistanceKm('0.5');
    setPricePerNightTHB('');
    setNights(String(computedNights));
    setRating('');
    setRatingSource('Trip.com');
    setReviewCount('0');
    setPlatform('Trip.com');
    setCancellationPolicy('');
    setBreakfastIncluded(false);
    setLink('');
    setNote('');
    setModalOpen(true);
  };

  const openEditModal = (h: HotelQuote, appendPrice = false) => {
    setEditing(h);
    setAppendPriceMode(appendPrice);
    setName(h.name);
    setArea(h.area);
    setDistanceKm(String(h.distanceKm ?? 0));
    setPricePerNightTHB(h.pricePerNightTHB > 0 ? String(h.pricePerNightTHB) : '');
    setNights(String(h.nights || computedNights));
    setRating(h.rating);
    setRatingSource(h.ratingSource);
    setReviewCount(String(h.reviewCount || 0));
    setPlatform(h.platform);
    setCancellationPolicy(h.cancellationPolicy);
    setBreakfastIncluded(h.breakfastIncluded);
    setLink(h.link);
    setNote(h.note);
    setModalOpen(true);
  };

  const handleSaveHotel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const cny = Math.max(0, Number(pricePerNightTHB) || 0);
    const numNights = Math.max(1, Math.min(30, Math.round(Number(nights) || computedNights)));

    const payload = {
      name: name.trim(),
      area: area.trim(),
      distanceKm: Math.max(0, Number(distanceKm) || 0),
      pricePerNightTHB: cny,
      nights: numNights,
      rating: rating.trim(),
      ratingSource: ratingSource.trim() || 'Tự nhập',
      reviewCount: Math.max(0, Math.round(Number(reviewCount) || 0)),
      platform: platform.trim() || 'Tự nhập',
      cancellationPolicy: cancellationPolicy.trim(),
      breakfastIncluded,
      link: link.trim(),
      note: note.trim(),
      verified: editing ? editing.verified : false,
      userEntered: true,
    };

    if (editing) {
      onUpdateHotel(
        editing,
        payload,
        fxRate,
        appendPriceMode || (cny > 0 && cny !== editing.pricePerNightTHB)
      );
    } else {
      onAddHotel(payload, fxRate);
    }
    setModalOpen(false);
  };

  const previewModalTotalVND = calcHotelTotalVND(
    Number(pricePerNightTHB) || 0,
    Number(nights) || computedNights,
    fxRate
  );

  return (
    <div className="space-y-4">
      {/* Search & Provider Card */}
      <ThaiKanokCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#D4A437]">Module 12 · Tra cứu thủ công</p>
            <h2 className="font-serif-display text-xl font-bold text-[#F8FAFC] mt-0.5">
              Tra cứu khách sạn Bangkok
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 tabular-nums">
              Tỷ giá quy đổi hiện tại: 1 THB = {formatVND(fxRate)} · Ngân sách KS:{' '}
              <strong className="text-[#F8FAFC]">{formatCompactVND(hotelBudgetVND)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[44px] px-4 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm khách sạn</span>
          </button>
        </div>

        {rulesBlocked && (
          <div
            role="alert"
            className="rounded-xl bg-[#D4A437]/15 border border-[#D4A437]/45 p-3.5 text-xs text-[#FCA5A5] leading-relaxed"
          >
            Firestore trên dự án Firebase chưa cập nhật file <code className="font-mono">firestore.rules</code> mới
            cho mục Tra cứu (<code className="font-mono">flightQuotes</code>, <code className="font-mono">hotelQuotes</code>,{' '}
            <code className="font-mono">meta/seedLookup</code>). Vui lòng deploy lại <code className="font-mono">firestore.rules</code> trong Firebase Console để nạp danh sách gợi ý và lưu khách sạn.
          </div>
        )}

        {/* Require startDate if missing */}
        {!settings.startDate && (
          <div
            role="alert"
            className="rounded-xl bg-[#D97706]/15 border border-[#D97706]/45 p-3.5 space-y-2.5"
          >
            <p className="text-xs font-semibold text-[#FBBF24] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Chưa có ngày khởi hành (startDate). Vui lòng nhập ngày nhận phòng trước.</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="date"
                value={quickStartInput}
                onChange={(e) => setQuickStartInput(e.target.value)}
                className="min-h-[40px] rounded-lg bg-[#162238] border border-[#24324A] px-3 text-xs text-[#F8FAFC]"
              />
              <button
                type="button"
                onClick={() => {
                  if (/^\d{4}-\d{2}-\d{2}$/.test(quickStartInput)) {
                    onUpdateStartDate(quickStartInput);
                    setCheckin(quickStartInput);
                    setCheckout(addDaysISO(quickStartInput, settings.durationNights ?? 2));
                  }
                }}
                className="min-h-[40px] px-3 rounded-lg bg-[#D4A437] text-[#0B1220] text-xs font-semibold"
              >
                Lưu ngày khởi hành
              </button>
            </div>
          </div>
        )}

        {/* Search Parameters */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="htl-city" className="block text-xs text-[#94A3B8] mb-1">
              Thành phố
            </label>
            <input
              id="htl-city"
              type="text"
              maxLength={60}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm font-semibold text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
            />
          </div>
          <div>
            <label htmlFor="htl-in" className="block text-xs text-[#94A3B8] mb-1">
              Nhận phòng
            </label>
            <input
              id="htl-in"
              type="date"
              value={checkin}
              onChange={(e) => {
                const v = e.target.value;
                setCheckin(v);
                if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
                  setCheckout(addDaysISO(v, settings.durationNights ?? 2));
                }
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-2.5 text-xs sm:text-sm tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
            />
          </div>
          <div>
            <label htmlFor="htl-out" className="block text-xs text-[#94A3B8] mb-1">
              Trả phòng ({computedNights} đêm)
            </label>
            <input
              id="htl-out"
              type="date"
              value={checkout}
              onChange={(e) => setCheckout(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-2.5 text-xs sm:text-sm tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
            />
          </div>
          <div>
            <label htmlFor="htl-pax" className="block text-xs text-[#94A3B8] mb-1">
              Số khách
            </label>
            <input
              id="htl-pax"
              type="number"
              min={1}
              max={10}
              value={adults}
              onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 2))}
              className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
            />
          </div>
          <div>
            <span className="block text-xs text-[#94A3B8] mb-1">Số phòng</span>
            <div className="min-h-[44px] rounded-xl bg-[#1C2B45] border border-[#24324A] px-3 flex items-center text-sm font-medium text-[#F8FAFC]">
              1 phòng
            </div>
          </div>
        </div>

        {/* Provider Launcher Bar */}
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F8FAFC]">
              Mở trang tìm kiếm (mẫu – hãy thử link)
            </span>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-[#D4A437] hover:underline flex items-center gap-1"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Sửa link trong Cài đặt</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                  className="min-h-[48px] rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] px-3 py-2 flex items-center justify-between gap-2 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F8FAFC] truncate">{p.name}</p>
                    <p className="text-[11px] text-[#94A3B8] truncate">
                      {p.mode === 'prefill' ? 'Điền sẵn · mẫu – hãy thử link' : 'Trang chung · mẫu – hãy thử link'}
                    </p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-[#D4A437] shrink-0" />
                </a>
              );
            })}
          </div>

          {offlineMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#D4A437]/15 border border-[#D4A437]/45 px-3.5 py-2.5 text-xs font-medium text-[#FCA5A5]"
            >
              {offlineMsg}
            </div>
          )}
        </div>

        {/* Manual Entry Summary Box for Trip.com / Agoda */}
        <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#94A3B8]">
              Tóm tắt để nhập tay (Trip.com / Agoda)
            </p>
            <p className="text-xs font-medium text-[#F8FAFC] mt-0.5 tabular-nums">{manualSummary}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="min-h-[40px] px-3 rounded-lg bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-semibold text-[#D4A437] flex items-center gap-1.5 shrink-0 transition"
          >
            {copiedSummary ? <Check className="w-3.5 h-3.5 text-[#2BA68A]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSummary ? 'Đã sao chép' : 'Sao chép'}</span>
          </button>
        </div>
      </ThaiKanokCard>

      {confirmedMsg && (
        <div
          role="status"
          className="rounded-xl bg-[#2BA68A]/15 border border-[#2BA68A]/45 px-4 py-3 text-xs text-[#2BA68A] flex flex-wrap items-center justify-between gap-2"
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

      {/* Side-by-Side Comparison Table (up to 3 hotels) */}
      {comparedHotels.length > 0 && (
        <ThaiKanokCard className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
              So sánh cạnh nhau ({comparedHotels.length}/3)
            </h3>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-[#D4A437] hover:underline"
            >
              Bỏ chọn tất cả
            </button>
          </div>

          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full text-left border-collapse min-w-[520px] text-xs">
              <thead>
                <tr className="border-b border-[#24324A]">
                  <th className="py-2 pr-3 text-[#94A3B8] font-medium w-36">Tiêu chí</th>
                  {comparedHotels.map((h) => (
                    <th key={h.id} className="py-2 px-2 font-bold text-[#F8FAFC]">
                      <span className="block">{h.name}</span>
                      <span className="text-[11px] font-normal text-[#94A3B8]">{h.area}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24324A]">
                <tr>
                  <td className="py-2.5 pr-3 text-[#94A3B8]">Giá / đêm (THB)</td>
                  {comparedHotels.map((h) => (
                    <td key={h.id} className="py-2.5 px-2 tabular-nums font-semibold text-[#F8FAFC]">
                      {h.pricePerNightTHB > 0 ? formatTHB(h.pricePerNightTHB) : 'Chưa nhập'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-[#94A3B8]">Điểm đánh giá</td>
                  {comparedHotels.map((h) => (
                    <td key={h.id} className="py-2.5 px-2 text-[#F8FAFC]">
                      {h.rating || '—'}
                      {h.reviewCount > 0 ? ` (${h.reviewCount} lượt)` : ''}
                      <span className="block text-[11px] text-[#94A3B8]">{h.ratingSource}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-[#94A3B8]">Cách Bắc Kinh Lộ</td>
                  {comparedHotels.map((h) => (
                    <td key={h.id} className="py-2.5 px-2 tabular-nums text-[#F8FAFC]">
                      {h.distanceKm} km
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-[#94A3B8]">Chính sách hủy</td>
                  {comparedHotels.map((h) => (
                    <td key={h.id} className="py-2.5 px-2 text-[#F8FAFC]">
                      {h.cancellationPolicy || 'Chưa rõ'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-[#94A3B8]">Bữa sáng</td>
                  {comparedHotels.map((h) => (
                    <td key={h.id} className="py-2.5 px-2 text-[#F8FAFC]">
                      {h.breakfastIncluded ? 'Có bữa sáng' : 'Không gồm'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-[#94A3B8]">Tổng VND ({fxRate.toLocaleString('vi-VN')} ₫/฿)</td>
                  {comparedHotels.map((h) => {
                    const tot = calcHotelTotalVND(h.pricePerNightTHB, h.nights, fxRate);
                    return (
                      <td key={h.id} className="py-2.5 px-2 tabular-nums font-bold text-[#F8FAFC]">
                        {tot > 0 ? formatVND(tot) : 'Chưa nhập giá'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-[#94A3B8]">So với 3,2 tr</td>
                  {comparedHotels.map((h) => {
                    const tot = calcHotelTotalVND(h.pricePerNightTHB, h.nights, fxRate);
                    if (tot <= 0) {
                      return (
                        <td key={h.id} className="py-2.5 px-2 text-[#94A3B8]">
                          —
                        </td>
                      );
                    }
                    const diff = tot - 3_200_000;
                    return (
                      <td
                        key={h.id}
                        className={`py-2.5 px-2 tabular-nums font-semibold ${
                          diff <= 0 ? 'text-[#2BA68A]' : 'text-[#D4A437]'
                        }`}
                      >
                        {diff <= 0
                          ? `Rẻ hơn ${formatCompactVND(Math.abs(diff))}`
                          : `Cao hơn +${formatCompactVND(diff)}`}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </ThaiKanokCard>
      )}

      {compareWarning && (
        <div
          role="alert"
          className="rounded-xl bg-[#D97706]/15 border border-[#D97706]/45 px-3.5 py-2.5 text-xs font-medium text-[#FBBF24]"
        >
          {compareWarning}
        </div>
      )}

      {/* Hotel Shortlist */}
      <ThaiKanokCard className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
              Danh sách rút gọn ({hotelQuotes.length})
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Chọn tối đa 3 khách sạn để so sánh · Tổng VND = Giá THB × Số đêm × Tỷ giá
            </p>
          </div>
        </div>

        {hotelQuotes.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <Building2 className="w-8 h-8 text-[#D4A437]/60 mx-auto" />
            <p className="text-sm text-[#94A3B8]">Chưa có khách sạn nào trong danh sách rút gọn.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {hotelQuotes.map((h) => {
              const totalVND = calcHotelTotalVND(h.pricePerNightTHB, h.nights, fxRate);
              const budgetDiff = totalVND - hotelBudgetVND;
              const isCompared = compareIds.includes(h.id);
              const showHist = expandedHistoryId === h.id;
              const validLink = buildProviderUrl(h.link, {});
              const historyPoints = (h.priceHistory || []).map((pt) => ({
                value: pt.pricePerNightTHB,
                timestamp: pt.recordedAt,
                label: `${pt.platform} · ${formatCompactVND(pt.totalVND)}`,
              }));

              return (
                <div
                  key={h.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    isCompared
                      ? 'bg-[#FFFDF7] border-[#D4A437]'
                      : 'bg-[#162238] border-[#24324A]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-semibold text-[#D4A437]">{h.platform || 'Trip.com'}</span>
                        <span className="text-[#94A3B8]">·</span>
                        <span className="tabular-nums text-[#94A3B8]">
                          Cách Bắc Kinh Lộ {h.distanceKm} km
                        </span>
                        {h.userEntered ? (
                          <span className="px-2 py-0.5 rounded-md bg-[#1C2B45] text-[#94A3B8] font-medium">
                            tự nhập – chưa xác minh
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-[#D97706]/15 text-[#FBBF24] font-medium">
                            {h.ratingSource || 'chưa xác minh'}
                          </span>
                        )}
                      </div>

                      <h4 className="text-base font-bold text-[#F8FAFC]">{h.name}</h4>
                      <p className="text-xs text-[#94A3B8]">
                        {h.area || 'Bangkok'} · Điểm: <strong className="text-[#2BA68A]">{h.rating || '—'}</strong>
                        {h.reviewCount > 0 ? ` (${h.reviewCount} lượt)` : ''} ·{' '}
                        {h.breakfastIncluded ? 'Có bữa sáng' : 'Không bữa sáng'}
                      </p>
                      <p className="text-xs text-[#94A3B8]">
                        Hủy phòng: {h.cancellationPolicy || 'Chưa rõ'} · Cập nhật{' '}
                        {formatDateTimeVN(h.foundAt)}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {h.pricePerNightTHB > 0 ? (
                        <>
                          <p className="text-lg font-bold tabular-nums text-[#F8FAFC]">
                            {formatVND(totalVND)}
                          </p>
                          <p className="text-xs text-[#94A3B8] tabular-nums">
                            {formatTHB(h.pricePerNightTHB)}/đêm × {h.nights} đêm
                          </p>
                          <p
                            className={`text-xs font-semibold tabular-nums mt-0.5 ${
                              budgetDiff <= 0 ? 'text-[#2BA68A]' : 'text-[#D4A437]'
                            }`}
                          >
                            {budgetDiff <= 0
                              ? `Rẻ hơn ngân sách ${formatCompactVND(Math.abs(budgetDiff))}`
                              : `Vượt ngân sách +${formatCompactVND(budgetDiff)}`}
                          </p>
                        </>
                      ) : (
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-[#1C2B45] text-xs font-semibold text-[#94A3B8]">
                          Giá chưa biết
                        </span>
                      )}
                    </div>
                  </div>

                  {h.note && <p className="text-xs text-[#94A3B8]">{h.note}</p>}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => toggleCompare(h.id)}
                      className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold transition ${
                        isCompared
                          ? 'bg-[#D4A437] border-[#D4A437] text-[#0B1220]'
                          : 'bg-[#162238] hover:bg-[#1C2B45] border-[#24324A] text-[#F8FAFC]'
                      }`}
                    >
                      {isCompared ? 'Đã chọn so sánh' : '+ So sánh'}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(h, true)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center gap-1.5 transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{h.pricePerNightTHB > 0 ? 'Cập nhật giá' : 'Nhập giá'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedHistoryId(showHist ? null : h.id)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center gap-1.5 transition"
                    >
                      <History className="w-3.5 h-3.5 text-[#D4A437]" />
                      <span>Lịch sử giá ({historyPoints.length})</span>
                    </button>

                    <button
                      type="button"
                      disabled={totalVND <= 0}
                      onClick={() => {
                        onConfirmHotel(
                          h,
                          checkin || settings.startDate || '2027-11-24',
                          checkout || addDaysISO(settings.startDate || '2027-11-24', h.nights),
                          totalVND
                        );
                        setConfirmedMsg(
                          `Đã chốt "${h.name}" (${formatCompactVND(totalVND)}) vào Đặt chỗ & Ngân sách.`
                        );
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#2BA68A] hover:bg-[#239077] disabled:opacity-45 text-[#0B1220] text-xs font-semibold transition"
                    >
                      Chốt khách sạn này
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
                        className="min-h-[40px] px-3 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#D4A437] flex items-center gap-1 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Mở link</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteHotel(h)}
                      aria-label="Xóa khách sạn"
                      className="min-w-[40px] min-h-[40px] rounded-xl text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center ml-auto transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {showHist && (
                    <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3 space-y-2">
                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        Lịch sử giá (THB/đêm) · {h.name}
                      </p>
                      <MiniPriceChart
                        points={historyPoints}
                        formatValue={(v) => formatTHB(v)}
                        emptyText="Chưa có mốc giá nào. Nhập giá và lưu để ghi mốc đầu tiên."
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ThaiKanokCard>

      {/* Add / Edit / Update Price Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <ThaiKanokCard className="w-full sm:max-w-lg rounded-b-none sm:rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
                  {editing
                    ? appendPriceMode
                      ? 'Cập nhật giá & thông tin khách sạn'
                      : 'Sửa khách sạn'
                    : 'Thêm khách sạn vào shortlist'}
                </h3>
                <p className="text-[11px] text-[#94A3B8]">
                  tự nhập – chưa xác minh · Mỗi lần đổi giá sẽ thêm 1 mốc lịch sử
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1C2B45] text-[#F8FAFC] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHotel} className="space-y-3">
              <div>
                <label htmlFor="hq-name" className="block text-xs text-[#94A3B8] mb-1">
                  Tên khách sạn *
                </label>
                <input
                  id="hq-name"
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="hq-area" className="block text-xs text-[#94A3B8] mb-1">
                    Khu vực
                  </label>
                  <input
                    id="hq-area"
                    type="text"
                    maxLength={120}
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Bắc Kinh Lộ / Haizhu Square"
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="hq-dist" className="block text-xs text-[#94A3B8] mb-1">
                    Cách Bắc Kinh Lộ (km)
                  </label>
                  <input
                    id="hq-dist"
                    type="number"
                    step="0.01"
                    min={0}
                    max={200}
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm tabular-nums text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="hq-cny" className="block text-xs text-[#94A3B8] mb-1">
                    Giá mỗi đêm (THB)
                  </label>
                  <input
                    id="hq-cny"
                    type="number"
                    step="any"
                    min={0}
                    max={100000}
                    value={pricePerNightTHB}
                    onChange={(e) => setPricePerNightTHB(e.target.value)}
                    placeholder="Để trống nếu chưa biết"
                    className="w-full min-h-[48px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-base font-semibold tabular-nums text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="hq-nights" className="block text-xs text-[#94A3B8] mb-1">
                    Số đêm
                  </label>
                  <input
                    id="hq-nights"
                    type="number"
                    min={1}
                    max={30}
                    value={nights}
                    onChange={(e) => setNights(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-base font-semibold tabular-nums text-[#F8FAFC]"
                  />
                </div>
              </div>

              {previewModalTotalVND > 0 && (
                <div className="rounded-xl bg-[#2BA68A]/15 border border-[#2BA68A]/45 px-3 py-2 text-xs text-[#2BA68A] font-medium tabular-nums">
                  Tổng quy đổi tự động: <strong>{formatVND(previewModalTotalVND)}</strong> ({pricePerNightTHB} ฿ ×{' '}
                  {nights} đêm × {fxRate.toLocaleString('vi-VN')} ₫)
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="hq-rating" className="block text-xs text-[#94A3B8] mb-1">
                    Điểm
                  </label>
                  <input
                    id="hq-rating"
                    type="text"
                    maxLength={40}
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    placeholder="9.3/10"
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-2.5 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="hq-rsrc" className="block text-xs text-[#94A3B8] mb-1">
                    Nguồn điểm
                  </label>
                  <input
                    id="hq-rsrc"
                    type="text"
                    maxLength={80}
                    value={ratingSource}
                    onChange={(e) => setRatingSource(e.target.value)}
                    placeholder="Trip.com"
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-2.5 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="hq-revs" className="block text-xs text-[#94A3B8] mb-1">
                    Lượt đánh giá
                  </label>
                  <input
                    id="hq-revs"
                    type="number"
                    min={0}
                    value={reviewCount}
                    onChange={(e) => setReviewCount(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-2.5 text-sm tabular-nums text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="hq-plat" className="block text-xs text-[#94A3B8] mb-1">
                    Nền tảng
                  </label>
                  <input
                    id="hq-plat"
                    type="text"
                    maxLength={80}
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    placeholder="Booking.com / Trip.com / Agoda"
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div className="flex items-end">
                  <label className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 flex items-center gap-2 text-xs text-[#F8FAFC] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={breakfastIncluded}
                      onChange={(e) => setBreakfastIncluded(e.target.checked)}
                      className="w-4 h-4 accent-[#2BA68A]"
                    />
                    <span>Bao gồm bữa sáng</span>
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="hq-cancel" className="block text-xs text-[#94A3B8] mb-1">
                  Chính sách hủy
                </label>
                <input
                  id="hq-cancel"
                  type="text"
                  maxLength={160}
                  value={cancellationPolicy}
                  onChange={(e) => setCancellationPolicy(e.target.value)}
                  placeholder="Ví dụ: Hủy miễn phí trước 18:00 ngày nhận phòng"
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC]"
                />
              </div>

              <div>
                <label htmlFor="hq-link" className="block text-xs text-[#94A3B8] mb-1">
                  Link khách sạn (tùy chọn)
                </label>
                <input
                  id="hq-link"
                  type="url"
                  maxLength={400}
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC]"
                />
              </div>

              <div>
                <label htmlFor="hq-note" className="block text-xs text-[#94A3B8] mb-1">
                  Ghi chú (tùy chọn)
                </label>
                <input
                  id="hq-note"
                  type="text"
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC]"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] font-semibold text-sm transition"
              >
                {editing ? 'Lưu & thêm mốc lịch sử giá' : 'Lưu khách sạn'}
              </button>
            </form>
          </ThaiKanokCard>
        </div>
      )}
    </div>
  );
};
