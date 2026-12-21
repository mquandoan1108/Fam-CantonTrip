import React, { useState } from 'react';
import { Check, Copy, Edit3, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { formatCompactVND, formatDateVN } from '../lib/formatters';
import {
  BOOKING_STATUS_LABELS,
  BOOKING_TYPE_LABELS,
  type Booking,
  type BookingStatus,
  type BookingType,
} from '../types/trip';
import { ThaiKanokCard } from './BangkokMotifs';

interface BookingsViewProps {
  bookings: Booking[];
  onAddBooking: (data: Omit<Booking, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>) => void;
  onUpdateBooking: (
    booking: Booking,
    patch: Partial<Omit<Booking, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>>
  ) => void;
  onDeleteBooking: (booking: Booking) => void;
}

export const BookingsView: React.FC<BookingsViewProps> = ({
  bookings,
  onAddBooking,
  onUpdateBooking,
  onDeleteBooking,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [type, setType] = useState<BookingType>('flight');
  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [confirmationCode, setConfirmationCode] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [amountVND, setAmountVND] = useState('0');
  const [status, setStatus] = useState<BookingStatus>('pending');
  const [note, setNote] = useState('');

  const openAdd = () => {
    setEditing(null);
    setType('other');
    setTitle('');
    setProvider('');
    setConfirmationCode('');
    setDateFrom('');
    setDateTo('');
    setAmountVND('0');
    setStatus('pending');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (b: Booking) => {
    setEditing(b);
    setType(b.type);
    setTitle(b.title);
    setProvider(b.provider);
    setConfirmationCode(b.confirmationCode);
    setDateFrom(b.dateFrom);
    setDateTo(b.dateTo);
    setAmountVND(String(b.amountVND || 0));
    setStatus(b.status);
    setNote(b.note);
    setModalOpen(true);
  };

  const handleCopyCode = async (b: Booking) => {
    if (!b.confirmationCode) return;
    try {
      await navigator.clipboard.writeText(b.confirmationCode);
      setCopiedId(b.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      type,
      title: title.trim(),
      provider: provider.trim(),
      confirmationCode: confirmationCode.trim(),
      dateFrom: dateFrom.trim(),
      dateTo: dateTo.trim(),
      amountVND: Math.max(0, Number(amountVND) || 0),
      status,
      note: note.trim(),
    };
    if (editing) {
      onUpdateBooking(editing, payload);
    } else {
      onAddBooking(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <ThaiKanokCard className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-serif-display text-xl font-bold text-[#F8FAFC]">
            Quản lý đặt chỗ & Mã xác nhận
          </h2>
          <p className="text-xs text-[#94A3B8] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2BA68A] shrink-0" />
            <span>Bảo mật: Không lưu ảnh hay số hộ chiếu / thị thực trong ứng dụng.</span>
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="min-h-[44px] px-4 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm đặt chỗ</span>
        </button>
      </ThaiKanokCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bookings.map((b) => {
          const statusColor =
            b.status === 'paid'
              ? '#2BA68A'
              : b.status === 'booked'
                ? '#FBBF24'
                : b.status === 'cancelled'
                  ? '#F87171'
                  : '#94A3B8';

          return (
            <ThaiKanokCard key={b.id} className="p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-[#94A3B8]">
                      {BOOKING_TYPE_LABELS[b.type]} ·{' '}
                      <span className="font-semibold" style={{ color: statusColor }}>
                        {BOOKING_STATUS_LABELS[b.status]}
                      </span>
                    </p>
                    <h3 className="text-base font-semibold text-[#F8FAFC] mt-0.5">{b.title}</h3>
                  </div>

                  <div className="flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(b)}
                      aria-label="Sửa đặt chỗ"
                      className="min-w-[44px] min-h-[44px] rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] flex items-center justify-center transition"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBooking(b)}
                      aria-label="Xóa đặt chỗ"
                      className="min-w-[44px] min-h-[44px] rounded-lg text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8]">Nhà cung cấp:</span>
                    <span className="text-[#F8FAFC] font-medium">
                      {b.provider || 'Chưa điền'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8]">Mã xác nhận:</span>
                    {b.confirmationCode ? (
                      <button
                        type="button"
                        onClick={() => handleCopyCode(b)}
                        className="min-h-[36px] px-2.5 rounded-lg bg-[#162238] border border-[#24324A] text-[#D4A437] font-mono font-semibold flex items-center gap-1.5 hover:bg-[#1C2B45] transition"
                      >
                        <span>{b.confirmationCode}</span>
                        {copiedId === b.id ? (
                          <Check className="w-3.5 h-3.5 text-[#2BA68A]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    ) : (
                      <span className="text-[#64748B]">Chưa có mã</span>
                    )}
                  </div>
                  {(b.dateFrom || b.dateTo) && (
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-[#94A3B8]">Thời gian:</span>
                      <span className="text-[#F8FAFC]">
                        {b.dateFrom ? formatDateVN(b.dateFrom) : '?'} →{' '}
                        {b.dateTo ? formatDateVN(b.dateTo) : '?'}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 tabular-nums">
                    <span className="text-[#94A3B8]">Giá trị:</span>
                    <span className="text-[#F8FAFC] font-semibold">
                      {formatCompactVND(b.amountVND)}
                    </span>
                  </div>
                </div>

                {b.note && <p className="text-xs text-[#94A3B8]">{b.note}</p>}
              </div>
            </ThaiKanokCard>
          );
        })}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <ThaiKanokCard className="w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
                {editing ? 'Cập nhật đặt chỗ' : 'Thêm đặt chỗ'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1C2B45] text-[#F8FAFC] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="bkg-type" className="block text-xs text-[#94A3B8] mb-1">
                    Loại
                  </label>
                  <select
                    id="bkg-type"
                    value={type}
                    onChange={(e) => setType(e.target.value as BookingType)}
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                  >
                    {Object.entries(BOOKING_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="bkg-status" className="block text-xs text-[#94A3B8] mb-1">
                    Trạng thái
                  </label>
                  <select
                    id="bkg-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as BookingStatus)}
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                  >
                    {Object.entries(BOOKING_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="bkg-title" className="block text-xs text-[#94A3B8] mb-1">
                  Tên mục đặt chỗ *
                </label>
                <input
                  id="bkg-title"
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="bkg-provider" className="block text-xs text-[#94A3B8] mb-1">
                    Hãng / Khách sạn
                  </label>
                  <input
                    id="bkg-provider"
                    type="text"
                    maxLength={120}
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    placeholder="China Southern / Trip.com"
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:outline-none focus:border-[#D4A437]"
                  />
                </div>
                <div>
                  <label htmlFor="bkg-code" className="block text-xs text-[#94A3B8] mb-1">
                    Mã xác nhận
                  </label>
                  <input
                    id="bkg-code"
                    type="text"
                    maxLength={60}
                    value={confirmationCode}
                    onChange={(e) => setConfirmationCode(e.target.value)}
                    placeholder="PNR / Booking ID"
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:outline-none focus:border-[#D4A437]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="bkg-from" className="block text-xs text-[#94A3B8] mb-1">
                    Từ ngày
                  </label>
                  <input
                    id="bkg-from"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                  />
                </div>
                <div>
                  <label htmlFor="bkg-to" className="block text-xs text-[#94A3B8] mb-1">
                    Đến ngày
                  </label>
                  <input
                    id="bkg-to"
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="bkg-amount" className="block text-xs text-[#94A3B8] mb-1">
                  Số tiền (VND)
                </label>
                <input
                  id="bkg-amount"
                  type="number"
                  min={0}
                  value={amountVND}
                  onChange={(e) => setAmountVND(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                />
              </div>

              <div>
                <label htmlFor="bkg-note" className="block text-xs text-[#94A3B8] mb-1">
                  Ghi chú (không nhập số hộ chiếu)
                </label>
                <input
                  id="bkg-note"
                  type="text"
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] font-semibold text-sm transition"
              >
                {editing ? 'Lưu thay đổi' : 'Lưu đặt chỗ'}
              </button>
            </form>
          </ThaiKanokCard>
        </div>
      )}
    </div>
  );
};
