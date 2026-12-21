import React from 'react';
import { History } from 'lucide-react';
import { formatDateTimeVN } from '../lib/formatters';
import { ACTOR_NAMES, type ActivityLogEntry } from '../types/trip';
import { ThaiKanokCard } from './BangkokMotifs';

interface ActivityLogViewProps {
  logs: ActivityLogEntry[];
}

export const ActivityLogView: React.FC<ActivityLogViewProps> = ({ logs }) => {
  return (
    <div className="space-y-4">
      <ThaiKanokCard className="p-4 sm:p-5 space-y-1">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-[#D4A437]" />
          <h2 className="font-serif-display text-xl font-bold text-[#F8FAFC]">
            Nhật ký thay đổi
          </h2>
        </div>
        <p className="text-xs text-[#94A3B8]">
          Ghi nhận tự động ai đã thêm, sửa, xóa hoặc đánh dấu mục nào và thời điểm thực hiện
        </p>
      </ThaiKanokCard>

      <ThaiKanokCard className="p-4">
        {logs.length === 0 ? (
          <p className="text-sm text-[#94A3B8] py-4 text-center">Chưa có lịch sử thay đổi.</p>
        ) : (
          <ul className="divide-y divide-[#24324A]">
            {logs.map((entry) => (
              <li
                key={entry.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
              >
                <div className="min-w-0">
                  <p className="text-sm text-[#F8FAFC]">
                    <span className="font-semibold text-[#D4A437]">
                      {ACTOR_NAMES[entry.actor] || entry.actor}
                    </span>{' '}
                    · <span className="text-[#94A3B8]">{entry.module}</span>
                  </p>
                  <p className="text-sm text-[#F8FAFC] mt-0.5">{entry.summary}</p>
                </div>
                <span className="text-xs text-[#94A3B8] tabular-nums shrink-0">
                  {formatDateTimeVN(entry.clientTimestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </ThaiKanokCard>
    </div>
  );
};
