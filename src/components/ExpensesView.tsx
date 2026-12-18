import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { formatCNY, formatCompactVND, formatDateVN, formatVND } from '../lib/formatters';
import {
  CATEGORY_LABELS,
  type BudgetLine,
  type Expense,
} from '../types/trip';
import { LingnanCard } from './LingnanMotifs';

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
      <LingnanCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#C8102E]">Chi tiêu thực tế</p>
            <h2 className="font-serif-display text-2xl font-bold text-[#1C1917] mt-0.5">
              Tổng đã chi: <span className="tabular-nums">{formatCompactVND(totalActual)}</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="min-h-[48px] px-4 rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white text-sm font-semibold flex items-center gap-2 transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm nhanh</span>
          </button>
        </div>
      </LingnanCard>

      {/* Planned vs Actual Table */}
      <LingnanCard className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
            Kế hoạch vs Thực tế theo hạng mục
          </h3>
          <span className="text-xs text-[#6B6560]">Chạm số kế hoạch để sửa</span>
        </div>

        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left border-collapse min-w-[420px]">
            <thead>
              <tr className="border-b border-[#E7E2D8] text-xs text-[#6B6560]">
                <th className="py-2.5 font-medium">Hạng mục</th>
                <th className="py-2.5 font-medium text-right">Kế hoạch</th>
                <th className="py-2.5 font-medium text-right">Thực tế</th>
                <th className="py-2.5 font-medium text-right">Còn lại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E2D8] text-sm">
              {budgetLines.map((line) => {
                const actual = actualByCat[line.categoryKey] || 0;
                const diff = line.plannedVND - actual;
                const isEditing = editingLineId === line.id;

                return (
                  <tr key={line.id} className="hover:bg-[#FAF8F5]">
                    <td className="py-3 pr-2">
                      <span className="font-medium text-[#1C1917] block">
                        {CATEGORY_LABELS[line.categoryKey]}
                      </span>
                      <span className="text-xs text-[#6B6560]">{line.label}</span>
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
                            className="w-28 min-h-[38px] rounded-lg bg-[#FFFFFF] border border-[#C8102E] px-2 text-right text-sm text-[#1C1917] focus:outline-none"
                          />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditPlan(line)}
                          className="min-h-[40px] px-2 rounded-lg hover:bg-[#F3EFE6] text-[#1C1917] underline decoration-[#E7E2D8] underline-offset-4"
                        >
                          {formatCompactVND(line.plannedVND)}
                        </button>
                      )}
                    </td>
                    <td className="py-3 text-right tabular-nums text-[#1C1917]">
                      {formatCompactVND(actual)}
                    </td>
                    <td
                      className={`py-3 text-right tabular-nums font-medium ${
                        diff >= 0 ? 'text-[#15805B]' : 'text-[#C8102E]'
                      }`}
                    >
                      {diff >= 0 ? formatCompactVND(diff) : `-${formatCompactVND(Math.abs(diff))}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#E7E2D8] font-bold text-sm">
                <td className="py-3 text-[#C8102E]">Tổng cộng</td>
                <td className="py-3 text-right tabular-nums text-[#1C1917]">
                  {formatCompactVND(totalPlanned)}
                </td>
                <td className="py-3 text-right tabular-nums text-[#1C1917]">
                  {formatCompactVND(totalActual)}
                </td>
                <td
                  className={`py-3 text-right tabular-nums ${
                    totalPlanned - totalActual >= 0 ? 'text-[#15805B]' : 'text-[#C8102E]'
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
      </LingnanCard>

      {/* Expense List */}
      <LingnanCard className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
            Lịch sử khoản chi ({expenses.length})
          </h3>
        </div>

        {expenses.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-sm text-[#6B6560]">Chưa có khoản chi nào được ghi nhận.</p>
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className="min-h-[44px] px-4 rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] text-xs font-semibold text-[#C8102E]"
            >
              Ghi khoản chi đầu tiên
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#E7E2D8]">
            {expenses.map((exp) => (
              <li key={exp.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#1C1917] truncate">{exp.title}</p>
                  <p className="text-xs text-[#6B6560] mt-0.5 tabular-nums">
                    {CATEGORY_LABELS[exp.category]} · Đã chi · {formatDateVN(exp.date)}
                  </p>
                  {exp.note && <p className="text-xs text-[#6B6560] mt-0.5 truncate">{exp.note}</p>}
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-bold tabular-nums text-[#1C1917]">
                    {formatCompactVND(exp.amountVND)}
                  </p>
                  {exp.currency === 'CNY' && (
                    <p className="text-[11px] text-[#6B6560] tabular-nums">
                      {formatCNY(exp.amount)} · tỷ giá {formatVND(exp.fxRateUsed)}
                    </p>
                  )}
                </div>

                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditExpense(exp)}
                    aria-label="Sửa khoản chi"
                    className="min-w-[44px] min-h-[44px] rounded-lg text-[#6B6560] hover:text-[#1C1917] flex items-center justify-center transition"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(exp)}
                    aria-label="Xóa khoản chi"
                    className="min-w-[44px] min-h-[44px] rounded-lg text-[#6B6560] hover:text-[#C8102E] flex items-center justify-center transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </LingnanCard>
    </div>
  );
};
