import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { formatTHB, formatCompactVND, formatDateVN, formatVND } from '../lib/formatters';
import {
  CATEGORY_LABELS,
  type BudgetLine,
  type Expense,
} from '../types/trip';
import { ThaiKanokCard } from './BangkokMotifs';

interface ExpensesViewProps {
  budgetLines: BudgetLine[];
  expenses: Expense[];
  onOpenQuickAdd: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onUpdateBudgetLine: (line: BudgetLine, plannedVND: number) => void;
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  budgetLines,
  expenses,
  onOpenQuickAdd,
  onEditExpense,
  onDeleteExpense,
  onUpdateBudgetLine,
}) => {
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [editingPlanVal, setEditingPlanVal] = useState('');

  const actualByCat = useMemo(() => {
    const map: Record<string, number> = {};
    for (const exp of expenses) {
      map[exp.category] = (map[exp.category] || 0) + exp.amountVND;
    }
    return map;
  }, [expenses]);

  const totalPlanned = budgetLines.reduce((s, b) => s + b.plannedVND, 0);
  const totalActual = expenses.reduce((s, e) => s + e.amountVND, 0);

  const startEditPlan = (line: BudgetLine) => {
    setEditingLineId(line.id);
    setEditingPlanVal(String(line.plannedVND));
  };

  const saveEditPlan = (line: BudgetLine) => {
    const parsed = Number(editingPlanVal);
    if (Number.isFinite(parsed) && parsed >= 0) {
      onUpdateBudgetLine(line, parsed);
    }
    setEditingLineId(null);
  };

  return (
    <div className="space-y-4">
      {/* Total Spent Banner */}
      <ThaiKanokCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#D4A437]">Chi tiêu thực tế</p>
            <h2 className="font-serif-display text-2xl font-bold text-[#F8FAFC] mt-0.5">
              Tổng đã chi: <span className="tabular-nums">{formatCompactVND(totalActual)}</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="min-h-[48px] px-4 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-sm font-semibold flex items-center gap-2 transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm nhanh</span>
          </button>
        </div>
      </ThaiKanokCard>

      {/* Planned vs Actual Table */}
      <ThaiKanokCard className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
            Kế hoạch vs Thực tế theo hạng mục
          </h3>
          <span className="text-xs text-[#94A3B8]">Chạm số kế hoạch để sửa</span>
        </div>

        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left border-collapse min-w-[420px]">
            <thead>
              <tr className="border-b border-[#24324A] text-xs text-[#94A3B8]">
                <th className="py-2.5 font-medium">Hạng mục</th>
                <th className="py-2.5 font-medium text-right">Kế hoạch</th>
                <th className="py-2.5 font-medium text-right">Thực tế</th>
                <th className="py-2.5 font-medium text-right">Còn lại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#24324A] text-sm">
              {budgetLines.map((line) => {
                const actual = actualByCat[line.categoryKey] || 0;
                const diff = line.plannedVND - actual;
                const isEditing = editingLineId === line.id;

                return (
                  <tr key={line.id} className="hover:bg-[#1C2B45]">
                    <td className="py-3 pr-2">
                      <span className="font-medium text-[#F8FAFC] block">
                        {CATEGORY_LABELS[line.categoryKey]}
                      </span>
                      <span className="text-xs text-[#94A3B8]">{line.label}</span>
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            value={editingPlanVal}
                            onChange={(e) => setEditingPlanVal(e.target.value)}
                            onBlur={() => saveEditPlan(line)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveEditPlan(line);
                              if (e.key === 'Escape') setEditingLineId(null);
                            }}
                            autoFocus
                            className="w-28 min-h-[38px] rounded-lg bg-[#162238] border border-[#D4A437] px-2 text-right text-sm text-[#F8FAFC] focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-end">
                          <button
                            type="button"
                            onClick={() => startEditPlan(line)}
                            className="min-h-[36px] px-2 rounded-lg hover:bg-[#1C2B45] text-[#F8FAFC] underline decoration-[#2F415E] underline-offset-4"
                          >
                            {formatCompactVND(line.plannedVND)}
                          </button>
                          {typeof line.capVND === 'number' && (
                            <span className="text-[11px] text-[#94A3B8] px-2">
                              trần {formatCompactVND(line.capVND)}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-right tabular-nums text-[#F8FAFC]">
                      {formatCompactVND(actual)}
                    </td>
                    <td
                      className={`py-3 text-right tabular-nums font-medium ${
                        diff >= 0 ? 'text-[#2BA68A]' : 'text-[#F87171]'
                      }`}
                    >
                      {diff >= 0 ? formatCompactVND(diff) : `-${formatCompactVND(Math.abs(diff))}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#24324A] font-bold text-sm">
                <td className="py-3 text-[#D4A437]">Tổng cộng</td>
                <td className="py-3 text-right tabular-nums text-[#F8FAFC]">
                  {formatCompactVND(totalPlanned)}
                </td>
                <td className="py-3 text-right tabular-nums text-[#F8FAFC]">
                  {formatCompactVND(totalActual)}
                </td>
                <td
                  className={`py-3 text-right tabular-nums ${
                    totalPlanned - totalActual >= 0 ? 'text-[#2BA68A]' : 'text-[#F87171]'
                  }`}
                >
                  {totalPlanned - totalActual >= 0
                    ? formatCompactVND(totalPlanned - totalActual)
                    : `-${formatCompactVND(Math.abs(totalPlanned - totalActual))}`}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </ThaiKanokCard>

      {/* Expense List */}
      <ThaiKanokCard className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
            Lịch sử khoản chi ({expenses.length})
          </h3>
        </div>

        {expenses.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-sm text-[#94A3B8]">Chưa có khoản chi nào được ghi nhận.</p>
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className="min-h-[44px] px-4 rounded-xl bg-[#162238] border border-[#24324A] text-xs font-semibold text-[#D4A437]"
            >
              Ghi khoản chi đầu tiên
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#24324A]">
            {expenses.map((exp) => (
              <li key={exp.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#F8FAFC] truncate">{exp.title}</p>
                  <p className="text-xs text-[#94A3B8] mt-0.5 tabular-nums">
                    {CATEGORY_LABELS[exp.category]} · Đã chi · {formatDateVN(exp.date)}
                  </p>
                  {exp.note && <p className="text-xs text-[#94A3B8] mt-0.5 truncate">{exp.note}</p>}
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-bold tabular-nums text-[#F8FAFC]">
                    {formatCompactVND(exp.amountVND)}
                  </p>
                  {exp.currency === 'THB' && (
                    <p className="text-[11px] text-[#94A3B8] tabular-nums">
                      {formatTHB(exp.amount)} · tỷ giá {formatVND(exp.fxRateUsed)}
                    </p>
                  )}
                </div>

                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditExpense(exp)}
                    aria-label="Sửa khoản chi"
                    className="min-w-[44px] min-h-[44px] rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] flex items-center justify-center transition"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(exp)}
                    aria-label="Xóa khoản chi"
                    className="min-w-[44px] min-h-[44px] rounded-lg text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ThaiKanokCard>
    </div>
  );
};
