import React from 'react';
import { formatDateTimeVN } from '../lib/formatters';

export interface MiniChartPoint {
  value: number;
  timestamp: number;
  label?: string;
}

interface MiniPriceChartProps {
  points: MiniChartPoint[];
  formatValue: (val: number) => string;
  emptyText?: string;
}

export const MiniPriceChart: React.FC<MiniPriceChartProps> = ({
  points,
  formatValue,
  emptyText = 'Chưa có lịch sử biến động giá.',
}) => {
  if (points.length === 0) {
    return <p className="text-xs text-[#6B6560]">{emptyText}</p>;
  }

  const sorted = [...points].sort((a, b) => a.timestamp - b.timestamp);
  const values = sorted.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal;

  const width = 280;
  const height = 74;
  const padX = 12;
  const padY = 12;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = sorted.map((pt, idx) => {
    const x =
      sorted.length === 1
        ? width / 2
        : padX + (idx / (sorted.length - 1)) * innerW;
    const y =
      span === 0
        ? height / 2
        : padY + (1 - (pt.value - minVal) / span) * innerH;
    return { x, y, pt };
  });

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const latest = sorted[sorted.length - 1];
  const first = sorted[0];
  const diff = latest.value - first.value;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
        <span className="text-[#6B6560]">
          Thấp nhất: <strong className="text-[#15805B]">{formatValue(minVal)}</strong> · Cao nhất:{' '}
          <strong className="text-[#1C1917]">{formatValue(maxVal)}</strong>
        </span>
        {sorted.length >= 2 && (
          <span
            className={`font-semibold ${
              diff < 0 ? 'text-[#15805B]' : diff > 0 ? 'text-[#C8102E]' : 'text-[#6B6560]'
            }`}
          >
            {diff === 0
              ? 'Không đổi'
              : diff < 0
                ? `Giảm ${formatValue(Math.abs(diff))}`
                : `Tăng +${formatValue(diff)}`}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-20 rounded-xl bg-[#FAF8F5] border border-[#E7E2D8]"
        role="img"
        aria-label="Biểu đồ lịch sử giá"
      >
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke="#E7E2D8"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        {coords.length >= 2 && (
          <path
            d={pathD}
            fill="none"
            stroke="#C8102E"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {coords.map((c, idx) => (
          <circle
            key={`${c.pt.timestamp}_${idx}`}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4 : 3}
            fill={idx === coords.length - 1 ? '#C8102E' : '#FFFFFF'}
            stroke="#C8102E"
            strokeWidth="1.8"
          />
        ))}
      </svg>

      <ul className="space-y-1 max-h-28 overflow-y-auto text-[11px]">
        {[...sorted].reverse().map((pt, idx) => (
          <li
            key={`${pt.timestamp}_${idx}`}
            className="flex items-center justify-between gap-2 text-[#6B6560] tabular-nums"
          >
            <span className="truncate">
              {formatDateTimeVN(pt.timestamp)}
              {pt.label ? ` · ${pt.label}` : ''}
            </span>
            <span className="font-semibold text-[#1C1917] shrink-0">
              {formatValue(pt.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
