import React from 'react';
import { History } from 'lucide-react';
import { formatDateTimeVN } from '../lib/formatters';
import { ACTOR_NAMES, type ActivityLogEntry } from '../types/trip';
import { LingnanCard } from './LingnanMotifs';

interface ActivityLogViewProps {
  logs: ActivityLogEntry[];
}

export const ActivityLogView: React.FC<ActivityLogViewProps> = ({ logs }) => {
  return (
    <div className="space-y-4">
      <LingnanCard className="p-4 sm:p-5 space-y-1">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-[#C8102E]" />
          <h2 className="font-serif-display text-xl font-bold text-[#1C1917]">
            Nhật ký thay đổi
          </h2>
        </div>
        <p className="text-xs text-[#6B6560]">
          Ghi nhận tự động ai đã thêm, sửa, xóa hoặc đánh dấu mục nào và thời điểm thực hiện
        </p>
      </LingnanCard>

      <LingnanCard className="p-4">
        {logs.length === 0 ? (
          <p className="text-sm text-[#6B6560] py-4 text-center">Chưa có lịch sử thay đổi.</p>
        ) : (
          <ul className="divide-y divide-[#E7E2D8]">
            {logs.map((entry) => (
              <li
                key={entry.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
              >
                <div className="min-w-0">
                  <p className="text-sm text-[#1C1917]">
                    <span className="font-semibold text-[#C8102E]">
                      {ACTOR_NAMES[entry.actor] || entry.actor}
                    </span>{' '}
                    · <span className="text-[#6B6560]">{entry.module}</span>
                  </p>
                  <p className="text-sm text-[#1C1917] mt-0.5">{entry.summary}</p>
                </div>
                <span className="text-xs text-[#6B6560] tabular-nums shrink-0">
                  {formatDateTimeVN(entry.clientTimestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </LingnanCard>
    </div>
  );
};
