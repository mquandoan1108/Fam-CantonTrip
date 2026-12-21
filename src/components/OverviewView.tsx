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
import { ThaiKanokCard } from './BangkokMotifs';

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
  needsBangkokMigration?: boolean;
  migratingBangkok?: boolean;
  onMigrateToBangkok?: (options?: { resetExpenses?: boolean; resetNotes?: boolean }) => Promise<boolean>;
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
  needsBangkokMigration,
  migratingBangkok,
  onMigrateToBangkok,
}) => {
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [migrateResetNotes, setMigrateResetNotes] = useState(true);
  const [migrateResetExpenses, setMigrateResetExpenses] = useState(false);
  const [migrationDone, setMigrationDone] = useState(false);

  const totalPlanned = budgetLines.reduce((sum, b) => sum + b.plannedVND, 0);
  const totalActual = expenses.reduce((sum, e) => sum + e.amountVND, 0);
  const target = settings.budgetTarget || 25_000_000;
  const cap = settings.budgetCap || 30_000_000;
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
        : '#2BA68A';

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
      {needsBangkokMigration && onMigrateToBangkok && !migrationDone && (
        <ThaiKanokCard className="p-4 border-[#D4A437]/50 bg-[#D4A437]/10 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#D4A437]">
                Phát hiện dữ liệu Quảng Châu cũ trong Firestore
              </p>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Nhấn nút bên dưới để ghi đè toàn bộ lịch trình, địa điểm, ngân sách (mục tiêu 25 tr / trần 30 tr), tỷ giá THB (800 ₫), Eleven Hotel và checklist sang kế hoạch <strong className="text-[#F8FAFC]">Bangkok 21/4 – 25/4/2027</strong>.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-[#CBD5E1]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={migrateResetNotes}
                onChange={(e) => setMigrateResetNotes(e.target.checked)}
                className="w-4 h-4 accent-[#D4A437] rounded"
              />
              <span>Thay ghi chú bằng mẹo Bangkok mới</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={migrateResetExpenses}
                onChange={(e) => setMigrateResetExpenses(e.target.checked)}
                className="w-4 h-4 accent-[#D4A437] rounded"
              />
              <span>Xóa chi tiêu cũ</span>
            </label>
          </div>
          <button
            type="button"
            disabled={migratingBangkok}
            onClick={async () => {
              const ok = await onMigrateToBangkok({
                resetNotes: migrateResetNotes,
                resetExpenses: migrateResetExpenses,
              });
              if (ok) setMigrationDone(true);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] disabled:opacity-60 text-[#0B1220] text-xs font-semibold transition"
          >
            {migratingBangkok ? 'Đang cập nhật dữ liệu Bangkok...' : 'Cập nhật dữ liệu Bangkok (21–25/4/2027)'}
          </button>
        </ThaiKanokCard>
      )}

      {migrationDone && (
        <div className="rounded-xl bg-[#2BA68A]/15 border border-[#2BA68A]/45 px-4 py-3 text-xs text-[#5EEAD4]">
          Đã cập nhật toàn bộ dữ liệu sang Bangkok tháng 4/2027 (mục tiêu 25 tr, trần 30 tr, tỷ giá mặc định 1 THB = 800 ₫).
        </div>
      )}

      {/* Top 2-column grid on desktop: Minimal Budget Progress + Flight Countdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <ThaiKanokCard className="lg:col-span-7 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#94A3B8]">Ngân sách chuyến đi</p>
              <h2 className="font-serif-display text-xl font-bold text-[#F8FAFC] mt-0.5">
                Kiểm soát chi tiêu
              </h2>
            </div>
            <button
              type="button"
              onClick={onQuickExpense}
              className="min-h-[44px] px-4 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-xs font-semibold flex items-center gap-1.5 transition shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm nhanh</span>
            </button>
          </div>

          {/* Slender Horizontal Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-[#94A3B8]">
                Mức dùng so với trần {formatCompactVND(cap)}
              </span>
              <span className="font-bold tabular-nums text-[#F8FAFC]">
                {Math.round(capRatio * 100)}%
              </span>
            </div>
            <div
              className="w-full h-2.5 rounded-full bg-[#1C2B45] overflow-hidden"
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
            <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3">
              <p className="text-xs text-[#94A3B8]">Kế hoạch</p>
              <p className="text-base sm:text-lg font-bold tabular-nums text-[#F8FAFC] mt-0.5">
                {formatCompactVND(totalPlanned)}
              </p>
            </div>
            <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3">
              <p className="text-xs text-[#94A3B8]">Đã chi</p>
              <p
                className="text-base sm:text-lg font-bold tabular-nums mt-0.5"
                style={{ color: barColor }}
              >
                {formatCompactVND(totalActual)}
              </p>
            </div>
            <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3">
              <p className="text-xs text-[#94A3B8]">
                {remainingVsTarget >= 0 ? 'Còn lại' : 'Vượt'}
              </p>
              <p
                className={`text-base sm:text-lg font-bold tabular-nums mt-0.5 ${
                  remainingVsTarget >= 0 ? 'text-[#2BA68A]' : 'text-[#F87171]'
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
                  ? 'rgba(200, 16, 46, 0.16)'
                  : thresholdState === 'warn'
                    ? 'rgba(217, 119, 6, 0.16)'
                    : 'rgba(43, 166, 138, 0.15)',
              borderColor:
                thresholdState === 'over'
                  ? 'rgba(248, 113, 113, 0.45)'
                  : thresholdState === 'warn'
                    ? 'rgba(251, 191, 36, 0.45)'
                    : 'rgba(43, 166, 138, 0.45)',
              color:
                thresholdState === 'over'
                  ? '#FCA5A5'
                  : thresholdState === 'warn'
                    ? '#FBBF24'
                    : '#5EEAD4',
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
        </ThaiKanokCard>

        {/* Flight countdown & progress */}
        <ThaiKanokCard className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#94A3B8]">Khởi hành dự kiến</p>
              <h2 className="font-serif-display text-xl font-bold text-[#F8FAFC] mt-0.5 tabular-nums">
                {formatDateVN(settings.startDate)}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="min-h-[44px] px-3 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center gap-1.5 transition shrink-0"
            >
              <Calendar className="w-4 h-4 text-[#D4A437]" />
              <span>Đổi ngày</span>
            </button>
          </div>

          <div className="rounded-xl bg-[#162238] border border-[#24324A] p-4">
            {tripDay !== null ? (
              <div className="space-y-1">
                <p className="text-xs text-[#2BA68A] font-semibold">Đang trong chuyến đi</p>
                <p className="font-serif-display text-2xl font-bold text-[#F8FAFC]">
                  Ngày {tripDay} / 5 tại Bangkok
                </p>
              </div>
            ) : daysUntil > 0 ? (
              <div className="space-y-1">
                <p className="text-xs text-[#D4A437] font-medium">Đếm ngược ngày bay</p>
                <p className="font-serif-display text-3xl font-bold tabular-nums text-[#F8FAFC]">
                  Còn {daysUntil} ngày
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-xs text-[#94A3B8]">Trạng thái lịch trình</p>
                <p className="font-serif-display text-xl font-bold text-[#F8FAFC]">
                  Đã qua ngày khởi hành dự kiến
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('checklist')}
              className="min-h-[44px] rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] p-3 text-left transition"
            >
              <span className="text-[#94A3B8] block">Checklist chuẩn bị</span>
              <span className="text-sm font-bold tabular-nums text-[#F8FAFC] mt-0.5 block">
                {completedChecklist} / {checklist.length} xong
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('itinerary')}
              className="min-h-[44px] rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] p-3 text-left transition"
            >
              <span className="text-[#94A3B8] block">Điểm lịch trình</span>
              <span className="text-sm font-bold tabular-nums text-[#F8FAFC] mt-0.5 block">
                {doneStops} / {totalStops} điểm
              </span>
            </button>
          </div>
        </ThaiKanokCard>
      </div>

      {/* Bottom 2-column grid: Next To-Do + Shared Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <ThaiKanokCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
                Việc cần làm tiếp theo
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Chạm để đánh dấu hoàn thành ngay
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('checklist')}
              className="min-h-[44px] px-3 text-xs font-semibold text-[#D4A437] hover:underline"
            >
              Xem tất cả
            </button>
          </div>

          {pendingChecklist.length === 0 ? (
            <p className="text-sm text-[#2BA68A] font-medium py-3">
              Mọi mục chuẩn bị trước chuyến đi đã hoàn tất!
            </p>
          ) : (
            <ul className="divide-y divide-[#24324A]">
              {pendingChecklist.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onToggleChecklist(item)}
                    className="w-full min-h-[48px] py-2.5 flex items-center gap-3 text-left hover:bg-[#162238] rounded-lg px-2 transition"
                  >
                    <Circle className="w-5 h-5 text-[#D4A437] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#F8FAFC] truncate">{item.title}</p>
                      <p className="text-xs text-[#94A3B8]">{item.category}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ThaiKanokCard>

        {/* Shared Quick Notes */}
        <ThaiKanokCard className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-[#D4A437]" />
              <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
                Ghi chú chung
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowNoteForm((v) => !v)}
              className="min-h-[44px] px-3 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] transition"
            >
              {showNoteForm ? 'Đóng' : '+ Thêm ghi chú'}
            </button>
          </div>

          {showNoteForm && (
            <form onSubmit={handleSaveNote} className="space-y-2.5 rounded-xl bg-[#162238] p-3 border border-[#24324A]">
              <input
                type="text"
                maxLength={120}
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Tiêu đề ghi chú (vd: Lưu ý hành lý)"
                className="w-full min-h-[44px] rounded-lg bg-[#0B1220] border border-[#24324A] px-3 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:outline-none focus:border-[#D4A437]"
              />
              <textarea
                rows={2}
                maxLength={1000}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Nội dung ghi chú..."
                className="w-full rounded-lg bg-[#0B1220] border border-[#24324A] p-3 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:outline-none focus:border-[#D4A437]"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-lg bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] font-semibold text-xs transition"
              >
                Lưu ghi chú
              </button>
            </form>
          )}

          {notes.length === 0 ? (
            <p className="text-sm text-[#94A3B8] py-2">
              Chưa có ghi chú nào. Thêm ghi chú về hành lý, sim, hoặc dặn dò chung tại đây.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className="rounded-xl bg-[#162238] border border-[#24324A] p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F8FAFC]">{n.title}</p>
                    {n.content && (
                      <p className="text-xs text-[#94A3B8] mt-1 whitespace-pre-wrap break-words">
                        {n.content}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(n)}
                    aria-label="Xóa ghi chú"
                    className="min-w-[44px] min-h-[44px] rounded-lg text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center shrink-0 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ThaiKanokCard>
      </div>
    </div>
  );
};
