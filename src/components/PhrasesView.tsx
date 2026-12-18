import React, { useMemo, useState } from 'react';
import { Check, Copy, Maximize2, X } from 'lucide-react';
import { PHRASES_DATA } from '../lib/seedData';
import type { PhraseItem } from '../types/trip';
import { LingnanCard } from './LingnanMotifs';

const CAT_LABELS: Record<'all' | PhraseItem['category'], string> = {
  all: 'Tất cả',
  taxi: 'Taxi',
  dining: 'Ăn uống',
  payment: 'Thanh toán',
  directions: 'Hỏi đường',
  shopping: 'Mua sắm',
};

export const PhrasesView: React.FC = () => {
  const [cat, setCat] = useState<'all' | PhraseItem['category']>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState<PhraseItem | null>(null);

  const list = useMemo(() => {
    if (cat === 'all') return PHRASES_DATA;
    return PHRASES_DATA.filter((p) => p.category === cat);
  }, [cat]);

  const handleCopy = async (item: PhraseItem) => {
    try {
      await navigator.clipboard.writeText(item.zh);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      <LingnanCard className="p-4 space-y-3">
        <div>
          <h2 className="font-serif-display text-xl font-bold text-[#1C1917]">
            Cụm từ hữu ích tiếng Quan Thoại
          </h2>
          <p className="text-xs text-[#6B6560]">
            {PHRASES_DATA.length} câu giao tiếp thiết yếu dùng ngoại tuyến khi đi taxi, ăn uống, hỏi đường
          </p>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(Object.keys(CAT_LABELS) as Array<keyof typeof CAT_LABELS>).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setCat(key)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 border ${
                cat === key
                  ? 'bg-[#C8102E] border-[#C8102E] text-white'
                  : 'bg-[#FAF8F5] border-[#E7E2D8] text-[#6B6560] hover:text-[#1C1917]'
              }`}
            >
              {CAT_LABELS[key]}
            </button>
          ))}
        </div>
      </LingnanCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {list.map((p) => (
          <LingnanCard key={p.id} className="p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#C8102E]">{CAT_LABELS[p.category]}</p>
              <p className="text-sm font-semibold text-[#1C1917]">{p.vi}</p>
              <p className="font-hanzi text-xl font-bold text-[#1C1917] pt-1">{p.zh}</p>
              <p className="text-xs text-[#6B6560] italic">{p.pinyin}</p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopy(p)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center justify-center gap-1.5 transition"
              >
                {copiedId === p.id ? (
                  <Check className="w-4 h-4 text-[#15805B]" />
                ) : (
                  <Copy className="w-4 h-4 text-[#6B6560]" />
                )}
                <span>{copiedId === p.id ? 'Đã chép' : 'Sao chép'}</span>
              </button>
              <button
                type="button"
                onClick={() => setZoomed(p)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-xs font-semibold text-white flex items-center gap-1.5 transition"
              >
                <Maximize2 className="w-4 h-4" />
                <span>Phóng to</span>
              </button>
            </div>
          </LingnanCard>
        ))}
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <LingnanCard className="w-full max-w-md p-6 space-y-5 text-center shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#C8102E]">
                {CAT_LABELS[zoomed.category]}
              </span>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                aria-label="Đóng"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F3EFE6] text-[#1C1917] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="font-hanzi text-3xl sm:text-4xl font-bold text-[#1C1917] leading-snug select-all py-3">
              {zoomed.zh}
            </p>
            <p className="text-sm font-medium text-[#C8102E]">{zoomed.pinyin}</p>
            <p className="text-sm text-[#6B6560] border-t border-[#E7E2D8] pt-3">
              {zoomed.vi}
            </p>
          </LingnanCard>
        </div>
      )}
    </div>
  );
};
