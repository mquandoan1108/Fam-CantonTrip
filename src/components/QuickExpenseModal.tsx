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
import { LingnanCard } from './LingnanMotifs';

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
    editingExpense ? editingExpense.currency : 'CNY'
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
    currency === 'CNY' ? Math.round(validAmount * fxCnyVnd) : Math.round(validAmount);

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingExpense ? 'Sửa chi phí' : 'Thêm nhanh chi phí'}
    >
      <LingnanCard className="w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif-display text-lg font-bold text-[#1C1917]">
              {editingExpense ? 'Cập nhật chi tiêu' : 'Thêm nhanh chi phí'}
            </h2>
            <p className="text-xs text-[#6B6560] tabular-nums">
              Tỷ giá quy đổi: 1 CNY = {formatVND(fxCnyVnd)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F3EFE6] hover:bg-[#EAE4D7] text-[#1C1917] flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Step 1: Amount + Currency */}
          <div className="space-y-1.5">
            <label htmlFor="exp-amount" className="block text-xs font-semibold text-[#1C1917]">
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
                placeholder={currency === 'CNY' ? 'Ví dụ: 120' : 'Ví dụ: 500000'}
                className="flex-1 min-h-[48px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3.5 text-lg font-semibold tabular-nums text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C8102E] focus:bg-white transition"
              />
              <div className="flex rounded-xl bg-[#F3EFE6] p-1 border border-[#E7E2D8]">
                {(['CNY', 'VND'] as CurrencyCode[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCurrency(c)}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                      currency === c
                        ? 'bg-[#C8102E] text-white'
                        : 'text-[#6B6560] hover:text-[#1C1917]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            {validAmount > 0 && (
              <p className="text-xs font-medium text-[#15805B] tabular-nums">
                Quy đổi lưu sổ: {formatVND(convertedVND)}
              </p>
            )}
          </div>

          {/* Step 2: Category */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#1C1917]">2. Hạng mục</span>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-medium border transition truncate ${
                    category === cat
                      ? 'bg-[#C8102E]/10 border-[#C8102E] text-[#C8102E] font-semibold'
                      : 'bg-[#FAF8F5] border-[#E7E2D8] text-[#6B6560] hover:text-[#1C1917]'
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
              <label htmlFor="exp-title" className="block text-xs text-[#6B6560] mb-1">
                Mô tả ngắn (tùy chọn)
              </label>
              <input
                id="exp-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Mặc định: ${CATEGORY_LABELS[category]}`}
                className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C8102E] focus:bg-white transition"
              />
            </div>
            <div>
              <label htmlFor="exp-date" className="block text-xs text-[#6B6560] mb-1">
                Ngày chi
              </label>
              <input
                id="exp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E] focus:bg-white transition"
              />
            </div>
          </div>

          <div>
            <label htmlFor="exp-note" className="block text-xs text-[#6B6560] mb-1">
              Ghi chú (tùy chọn)
            </label>
            <input
              id="exp-note"
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Quán Tao Tao Ju, trả qua Alipay"
              className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C8102E] focus:bg-white transition"
            />
          </div>

          {error && (
            <p className="text-xs text-[#C8102E]" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white font-semibold text-sm transition"
          >
            {editingExpense ? 'Lưu thay đổi' : 'Lưu khoản chi ngay'}
          </button>
        </form>
      </LingnanCard>
    </div>
  );
};
