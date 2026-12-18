import React, { useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import type { ChecklistItem } from '../types/trip';
import { LingnanCard } from './LingnanMotifs';

interface ChecklistViewProps {
  items: ChecklistItem[];
  onToggle: (item: ChecklistItem) => void;
  onAdd: (title: string, category: string) => void;
  onDelete: (item: ChecklistItem) => void;
}

export const ChecklistView: React.FC<ChecklistViewProps> = ({
  items,
  onToggle,
  onAdd,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Giấy tờ');

  const doneCount = items.filter((i) => i.done).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd(title.trim(), category);
    setTitle('');
  };

  return (
    <div className="space-y-4">
      <LingnanCard className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-display text-xl font-bold text-[#1C1917]">
              Checklist chuẩn bị trước chuyến đi
            </h2>
            <p className="text-xs text-[#6B6560] tabular-nums">
              Đã hoàn thành {doneCount} / {items.length} mục
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
          <input
            type="text"
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Thêm việc cần chuẩn bị..."
            className="sm:col-span-7 min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C8102E] focus:bg-white"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Phân loại"
            className="sm:col-span-3 min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-2.5 text-xs text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
          >
            <option value="Giấy tờ">Giấy tờ</option>
            <option value="Thanh toán">Thanh toán</option>
            <option value="Kết nối">Kết nối</option>
            <option value="An toàn">An toàn</option>
            <option value="Hành lý">Hành lý</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 min-h-[44px] rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white text-xs font-semibold flex items-center justify-center gap-1 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm</span>
          </button>
        </form>
      </LingnanCard>

      <LingnanCard className="p-2 sm:p-3">
        {items.length === 0 ? (
          <p className="text-sm text-[#6B6560] p-4 text-center">Chưa có mục checklist nào.</p>
        ) : (
          <ul className="divide-y divide-[#E7E2D8]">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-2 py-2 px-2">
                <button
                  type="button"
                  onClick={() => onToggle(item)}
                  className="flex-1 min-h-[48px] flex items-center gap-3 text-left"
                >
                  {item.done ? (
                    <CheckCircle2 className="w-5 h-5 text-[#15805B] shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#C8102E] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        item.done ? 'line-through text-[#6B6560]' : 'text-[#1C1917]'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs text-[#6B6560]">{item.category}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  aria-label="Xóa mục checklist"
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
  );
};
