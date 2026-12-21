import React, { useMemo, useState } from 'react';
import { Check, Copy, Maximize2, X } from 'lucide-react';
import { PHRASES_DATA } from '../lib/seedData';
import type { PhraseItem } from '../types/trip';
import { ThaiKanokCard } from './BangkokMotifs';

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
      await navigator.clipboard.writeText(item.th);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      <ThaiKanokCard className="p-4 space-y-3">
        <div>
          <h2 className="font-serif-display text-xl font-bold text-[#F8FAFC]">
            Cụm từ hữu ích tiếng Thái
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {PHRASES_DATA.length} câu giao tiếp thiết yếu dùng ngoại tuyến khi đi taxi, Grab, ăn uống, hỏi đường ở Bangkok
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
                  ? 'bg-[#D4A437] border-[#D4A437] text-[#0B1220]'
                  : 'bg-[#162238] border-[#24324A] text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {CAT_LABELS[key]}
            </button>
          ))}
        </div>
      </ThaiKanokCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {list.map((p) => (
          <ThaiKanokCard key={p.id} className="p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#D4A437]">{CAT_LABELS[p.category]}</p>
              <p className="text-sm font-semibold text-[#F8FAFC]">{p.vi}</p>
              <p className="font-thai text-xl font-bold text-[#F8FAFC] pt-1">{p.th}</p>
              <p className="text-xs text-[#94A3B8] italic">{p.pronunciation}</p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopy(p)}
                className="min-h-[44px] flex-1 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center justify-center gap-1.5 transition"
              >
                {copiedId === p.id ? (
                  <Check className="w-4 h-4 text-[#2BA68A]" />
                ) : (
                  <Copy className="w-4 h-4 text-[#94A3B8]" />
                )}
                <span>{copiedId === p.id ? 'Đã chép' : 'Sao chép'}</span>
              </button>
              <button
                type="button"
                onClick={() => setZoomed(p)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-xs font-semibold text-[#0B1220] flex items-center gap-1.5 transition"
              >
                <Maximize2 className="w-4 h-4" />
                <span>Phóng to</span>
              </button>
            </div>
          </ThaiKanokCard>
        ))}
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white text-black p-6 space-y-5 text-center shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-black/70">
                {CAT_LABELS[zoomed.category]}
              </span>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                aria-label="Đóng"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-black/5 hover:bg-black/10 text-black flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="font-thai text-3xl sm:text-4xl font-bold text-black select-all py-3">
              {zoomed.th}
            </p>
            <p className="text-sm font-medium text-black/75">{zoomed.pronunciation}</p>
            <p className="text-sm text-black/60 border-t border-black/15 pt-3">
              {zoomed.vi}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
