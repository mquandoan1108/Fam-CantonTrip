import React, { useState } from 'react';
import { X } from 'lucide-react';
import { formatVND, getTodayISO } from '../lib/formatters';
import {
  CATEGORY_LABELS,
  type ActorId,
  type CategoryKey,
  type CurrencyCode,
  type Expense,
} from '../types/trip';
import { ThaiKanokCard } from './BangkokMotifs';

interface QuickExpenseModalProps {
  open: boolean;
  onClose: () => void;
  fxCnyVnd: number;
  defaultPaidBy: ActorId;
  editingExpense?: Expense | null;
  onSave: (data: Omit<Expense, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>) => void;
}

const CATEGORIES: CategoryKey[] = [
  'food',
  'transport',
  'shopping',
  'sight',
  'hotel',
  'flight',
  'visa',
  'esim_ins',
  'reserve',
];

export const QuickExpenseModal: React.FC<QuickExpenseModalProps> = ({
  open,
  onClose,
  fxCnyVnd,
  defaultPaidBy,
  editingExpense,
  onSave,
}) => {
  const [amountStr, setAmountStr] = useState(
    editingExpense ? String(editingExpense.amount) : ''
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    editingExpense ? (editingExpense.currency === 'CNY' ? 'THB' : editingExpense.currency) : 'THB'
  );
  const [category, setCategory] = useState<CategoryKey>(
    editingExpense ? editingExpense.category : 'food'
  );
  const [title, setTitle] = useState(editingExpense ? editingExpense.title : '');
  const [date, setDate] = useState(editingExpense ? editingExpense.date : getTodayISO());
  const [note, setNote] = useState(editingExpense ? editingExpense.note : '');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const numericAmount = Number(amountStr.replace(/,/g, '.'));
  const validAmount = Number.isFinite(numericAmount) && numericAmount > 0 ? numericAmount : 0;
  const convertedVND =
    currency === 'THB' || currency === 'CNY'
      ? Math.round(validAmount * fxCnyVnd)
      : Math.round(validAmount);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validAmount <= 0 || validAmount > 500_000_000) {
      setError('Số tiền phải lớn hơn 0.');
      return;
    }
    const finalTitle = title.trim() || CATEGORY_LABELS[category];
    onSave({
      title: finalTitle,
      category,
      amount: validAmount,
      currency,
      fxRateUsed: fxCnyVnd,
      amountVND: Math.max(1, convertedVND),
      paidBy: editingExpense ? editingExpense.paidBy : defaultPaidBy,
      date: date || getTodayISO(),
      note: note.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingExpense ? 'Sửa chi phí' : 'Thêm nhanh chi phí'}
    >
      <ThaiKanokCard className="w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
              {editingExpense ? 'Cập nhật chi tiêu' : 'Thêm nhanh chi phí'}
            </h2>
            <p className="text-xs text-[#94A3B8] tabular-nums">
              Tỷ giá quy đổi: 1 THB = {formatVND(fxCnyVnd)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1C2B45] hover:bg-[#24324A] text-[#F8FAFC] flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Step 1: Amount + Currency */}
          <div className="space-y-1.5">
            <label htmlFor="exp-amount" className="block text-xs font-semibold text-[#F8FAFC]">
              1. Số tiền & tiền tệ
            </label>
            <div className="flex gap-2">
              <input
                id="exp-amount"
                type="number"
                step="any"
                inputMode="decimal"
                autoFocus
                required
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  setError(null);
                }}
                placeholder={currency === 'THB' ? 'Ví dụ: 300' : 'Ví dụ: 500000'}
                className="flex-1 min-h-[48px] rounded-xl bg-[#162238] border border-[#24324A] px-3.5 text-lg font-semibold tabular-nums text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220] transition"
              />
              <div className="flex rounded-xl bg-[#1C2B45] p-1 border border-[#24324A]">
                {(['THB', 'VND'] as CurrencyCode[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCurrency(c)}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                      currency === c
                        ? 'bg-[#D4A437] text-[#0B1220]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            {validAmount > 0 && (
              <p className="text-xs font-medium text-[#2BA68A] tabular-nums">
                Quy đổi lưu sổ: {formatVND(convertedVND)}
              </p>
            )}
          </div>

          {/* Step 2: Category */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#F8FAFC]">2. Hạng mục</span>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-medium border transition truncate ${
                    category === cat
                      ? 'bg-[#D4A437]/10 border-[#D4A437] text-[#D4A437] font-semibold'
                      : 'bg-[#162238] border-[#24324A] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label htmlFor="exp-title" className="block text-xs text-[#94A3B8] mb-1">
                Mô tả ngắn (tùy chọn)
              </label>
              <input
                id="exp-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Mặc định: ${CATEGORY_LABELS[category]}`}
                className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220] transition"
              />
            </div>
            <div>
              <label htmlFor="exp-date" className="block text-xs text-[#94A3B8] mb-1">
                Ngày chi
              </label>
              <input
                id="exp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220] transition"
              />
            </div>
          </div>

          <div>
            <label htmlFor="exp-note" className="block text-xs text-[#94A3B8] mb-1">
              Ghi chú (tùy chọn)
            </label>
            <input
              id="exp-note"
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Pad Thai Terminal 21, trả tiền mặt hoặc thẻ"
              className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220] transition"
            />
          </div>

          {error && (
            <p className="text-xs text-[#D4A437]" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] font-semibold text-sm transition"
          >
            {editingExpense ? 'Lưu thay đổi' : 'Lưu khoản chi ngay'}
          </button>
        </form>
      </ThaiKanokCard>
    </div>
  );
};
