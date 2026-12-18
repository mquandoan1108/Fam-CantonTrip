import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Circle,
  Plus,
  ShieldAlert,
  StickyNote,
  Trash2,
} from 'lucide-react';
import {
  formatCompactVND,
  formatDateVN,
  getDaysUntilTrip,
  getTripDayNumber,
} from '../lib/formatters';
import type {
  BudgetLine,
  ChecklistItem,
  Expense,
  ItineraryDay,
  ModuleId,
  TripNote,
  TripSettings,
} from '../types/trip';
import { LingnanCard } from './LingnanMotifs';

interface OverviewViewProps {
  settings: TripSettings;
  budgetLines: BudgetLine[];
  expenses: Expense[];
  checklist: ChecklistItem[];
  itineraryDays: ItineraryDay[];
  notes: TripNote[];
  onQuickExpense: () => void;
  onToggleChecklist: (item: ChecklistItem) => void;
  onAddNote: (title: string, content: string) => void;
  onDeleteNote: (note: TripNote) => void;
  onNavigate: (module: ModuleId) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  settings,
  budgetLines,
  expenses,
  checklist,
  itineraryDays,
  notes,
  onQuickExpense,
  onToggleChecklist,
  onAddNote,
  onDeleteNote,
  onNavigate,
}) => {
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);

  const totalPlanned = budgetLines.reduce((sum, b) => sum + b.plannedVND, 0);
  const totalActual = expenses.reduce((sum, e) => sum + e.amountVND, 0);
  const target = settings.budgetTarget || 43_000_000;
  const cap = settings.budgetCap || 45_000_000;
  const remainingVsTarget = target - totalActual;
  const capRatio = cap > 0 ? totalActual / cap : 0;
  const capPercent = Math.min(100, Math.round(capRatio * 100));

  let thresholdState: 'safe' | 'warn' | 'over' = 'safe';
  if (totalActual >= cap) {
    thresholdState = 'over';
  } else if (capRatio > 0.9) {
    thresholdState = 'warn';
  }

  const barColor =
    thresholdState === 'over'
      ? '#C8102E'
      : thresholdState === 'warn'
        ? '#D97706'
        : '#15805B';

  const thresholdLabel =
    thresholdState === 'over'
      ? `Vượt trần cứng ${formatCompactVND(cap)}`
      : thresholdState === 'warn'
        ? `Cảnh báo: Đã vượt 90% trần ${formatCompactVND(cap)}`
        : `Trong ngưỡng an toàn (mục tiêu ${formatCompactVND(target)})`;

  const tripDay = getTripDayNumber(settings.startDate);
  const daysUntil = getDaysUntilTrip(settings.startDate);

  const pendingChecklist = checklist.filter((i) => !i.done).slice(0, 4);
  const completedChecklist = checklist.filter((i) => i.done).length;
  const totalStops = itineraryDays.reduce((s, d) => s + d.stops.length, 0);
  const doneStops = itineraryDays.reduce(
    (s, d) => s + d.stops.filter((st) => st.done).length,
    0
  );

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteContent.trim()) return;
    onAddNote(noteTitle.trim() || 'Ghi chú chung', noteContent.trim());
    setNoteTitle('');
    setNoteContent('');
    setShowNoteForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Top 2-column grid on desktop: Minimal Budget Progress + Flight Countdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <LingnanCard className="lg:col-span-7 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#6B6560]">Ngân sách chuyến đi</p>
              <h2 className="font-serif-display text-xl font-bold text-[#1C1917] mt-0.5">
                Kiểm soát chi tiêu
              </h2>
            </div>
            <button
              type="button"
              onClick={onQuickExpense}
              className="min-h-[44px] px-4 rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white text-xs font-semibold flex items-center gap-1.5 transition shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm nhanh</span>
            </button>
          </div>

          {/* Slender Horizontal Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-[#6B6560]">
                Mức dùng so với trần {formatCompactVND(cap)}
              </span>
              <span className="font-bold tabular-nums text-[#1C1917]">
                {Math.round(capRatio * 100)}%
              </span>
            </div>
            <div
              className="w-full h-2.5 rounded-full bg-[#EFEAE0] overflow-hidden"
              role="progressbar"
              aria-valuenow={capPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${capPercent}%`,
                  backgroundColor: barColor,
                }}
              />
            </div>
          </div>

          {/* 3 Compact Primary Figures */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3">
              <p className="text-xs text-[#6B6560]">Kế hoạch</p>
              <p className="text-base sm:text-lg font-bold tabular-nums text-[#1C1917] mt-0.5">
                {formatCompactVND(totalPlanned)}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3">
              <p className="text-xs text-[#6B6560]">Đã chi</p>
              <p
                className="text-base sm:text-lg font-bold tabular-nums mt-0.5"
                style={{ color: barColor }}
              >
                {formatCompactVND(totalActual)}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3">
              <p className="text-xs text-[#6B6560]">
                {remainingVsTarget >= 0 ? 'Còn lại' : 'Vượt'}
              </p>
              <p
                className={`text-base sm:text-lg font-bold tabular-nums mt-0.5 ${
                  remainingVsTarget >= 0 ? 'text-[#15805B]' : 'text-[#C8102E]'
                }`}
              >
                {formatCompactVND(Math.abs(remainingVsTarget))}
              </p>
            </div>
          </div>

          {/* Explicit text + icon status indicator */}
          <div
            className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium border"
            style={{
              backgroundColor:
                thresholdState === 'over'
                  ? '#FEF2F2'
                  : thresholdState === 'warn'
                    ? '#FFFBEB'
                    : '#ECFDF5',
              borderColor:
                thresholdState === 'over'
                  ? '#FECACA'
                  : thresholdState === 'warn'
                    ? '#FDE68A'
                    : '#A7F3D0',
              color:
                thresholdState === 'over'
                  ? '#991B1B'
                  : thresholdState === 'warn'
                    ? '#B45309'
                    : '#15805B',
            }}
          >
            {thresholdState === 'over' ? (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            ) : thresholdState === 'warn' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{thresholdLabel}</span>
          </div>
        </LingnanCard>

        {/* Flight countdown & progress */}
        <LingnanCard className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#6B6560]">Khởi hành dự kiến</p>
              <h2 className="font-serif-display text-xl font-bold text-[#1C1917] mt-0.5 tabular-nums">
                {formatDateVN(settings.startDate)}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="min-h-[44px] px-3 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center gap-1.5 transition shrink-0"
            >
              <Calendar className="w-4 h-4 text-[#C8102E]" />
              <span>Đổi ngày</span>
            </button>
          </div>

          <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-4">
            {tripDay !== null ? (
              <div className="space-y-1">
                <p className="text-xs text-[#15805B] font-semibold">Đang trong chuyến đi</p>
                <p className="font-serif-display text-2xl font-bold text-[#1C1917]">
                  Ngày {tripDay} / 5 tại Quảng Châu
                </p>
              </div>
            ) : daysUntil > 0 ? (
              <div className="space-y-1">
                <p className="text-xs text-[#C8102E] font-medium">Đếm ngược ngày bay</p>
                <p className="font-serif-display text-3xl font-bold tabular-nums text-[#1C1917]">
                  Còn {daysUntil} ngày
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-xs text-[#6B6560]">Trạng thái lịch trình</p>
                <p className="font-serif-display text-xl font-bold text-[#1C1917]">
                  Đã qua ngày khởi hành dự kiến
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('checklist')}
              className="min-h-[44px] rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] p-3 text-left transition"
            >
              <span className="text-[#6B6560] block">Checklist chuẩn bị</span>
              <span className="text-sm font-bold tabular-nums text-[#1C1917] mt-0.5 block">
                {completedChecklist} / {checklist.length} xong
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('itinerary')}
              className="min-h-[44px] rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] p-3 text-left transition"
            >
              <span className="text-[#6B6560] block">Điểm lịch trình</span>
              <span className="text-sm font-bold tabular-nums text-[#1C1917] mt-0.5 block">
                {doneStops} / {totalStops} điểm
              </span>
            </button>
          </div>
        </LingnanCard>
      </div>

      {/* Bottom 2-column grid: Next To-Do + Shared Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <LingnanCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
                Việc cần làm tiếp theo
              </h3>
              <p className="text-xs text-[#6B6560]">
                Chạm để đánh dấu hoàn thành ngay
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('checklist')}
              className="min-h-[44px] px-3 text-xs font-semibold text-[#C8102E] hover:underline"
            >
              Xem tất cả
            </button>
          </div>

          {pendingChecklist.length === 0 ? (
            <p className="text-sm text-[#15805B] font-medium py-3">
              Mọi mục chuẩn bị trước chuyến đi đã hoàn tất!
            </p>
          ) : (
            <ul className="divide-y divide-[#E7E2D8]">
              {pendingChecklist.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onToggleChecklist(item)}
                    className="w-full min-h-[48px] py-2.5 flex items-center gap-3 text-left hover:bg-[#FAF8F5] rounded-lg px-2 transition"
                  >
                    <Circle className="w-5 h-5 text-[#C8102E] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#1C1917] truncate">{item.title}</p>
                      <p className="text-xs text-[#6B6560]">{item.category}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </LingnanCard>

        {/* Shared Quick Notes */}
        <LingnanCard className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-[#C8102E]" />
              <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
                Ghi chú chung
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowNoteForm((v) => !v)}
              className="min-h-[44px] px-3 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] transition"
            >
              {showNoteForm ? 'Đóng' : '+ Thêm ghi chú'}
            </button>
          </div>

          {showNoteForm && (
            <form onSubmit={handleSaveNote} className="space-y-2.5 rounded-xl bg-[#FAF8F5] p-3 border border-[#E7E2D8]">
              <input
                type="text"
                maxLength={120}
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Tiêu đề ghi chú (vd: Lưu ý hành lý)"
                className="w-full min-h-[44px] rounded-lg bg-[#FFFFFF] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C8102E]"
              />
              <textarea
                rows={2}
                maxLength={1000}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Nội dung ghi chú..."
                className="w-full rounded-lg bg-[#FFFFFF] border border-[#E7E2D8] p-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C8102E]"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-lg bg-[#C8102E] hover:bg-[#A90D26] text-white font-semibold text-xs transition"
              >
                Lưu ghi chú
              </button>
            </form>
          )}

          {notes.length === 0 ? (
            <p className="text-sm text-[#6B6560] py-2">
              Chưa có ghi chú nào. Thêm ghi chú về hành lý, sim, hoặc dặn dò chung tại đây.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1917]">{n.title}</p>
                    {n.content && (
                      <p className="text-xs text-[#6B6560] mt-1 whitespace-pre-wrap break-words">
                        {n.content}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(n)}
                    aria-label="Xóa ghi chú"
                    className="min-w-[44px] min-h-[44px] rounded-lg text-[#6B6560] hover:text-[#C8102E] flex items-center justify-center shrink-0 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </LingnanCard>
      </div>
    </div>
  );
};
