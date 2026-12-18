import React, { useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { LingnanCard } from './LingnanMotifs';

export interface AddressCardData {
  name: string;
  nameZh: string;
  address: string;
  addressZh: string;
  hours?: string;
  priceNote?: string;
}

interface AddressCardModalProps {
  place: AddressCardData | null;
  onClose: () => void;
}

export const AddressCardModal: React.FC<AddressCardModalProps> = ({ place, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!place) return null;

  const textForDriver = [place.nameZh, place.addressZh].filter(Boolean).join(' — ');
  const searchQuery = encodeURIComponent(place.addressZh || place.nameZh || place.name);
  const amapUrl = `https://www.amap.com/search?query=${searchQuery}`;
  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${place.name} ${place.addressZh || place.address} Guangzhou`
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(textForDriver || place.address || place.name);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Thẻ địa chỉ đưa tài xế"
    >
      <LingnanCard className="w-full sm:max-w-lg rounded-b-none sm:rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#C8102E]">Thẻ địa chỉ đưa tài xế taxi / Didi</p>
            <h2 className="font-serif-display text-xl font-bold text-[#1C1917] mt-0.5">
              {place.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thẻ địa chỉ"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F3EFE6] hover:bg-[#EAE4D7] text-[#1C1917] flex items-center justify-center shrink-0 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#FAF8F5] border border-[#E7E2D8] p-5 space-y-3 text-center">
          {place.nameZh && (
            <p className="font-hanzi text-3xl sm:text-4xl font-bold text-[#C8102E] leading-snug select-all">
              {place.nameZh}
            </p>
          )}
          <p className="font-hanzi text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-snug select-all">
            {place.addressZh || 'Chưa có địa chỉ chữ Hán'}
          </p>
          <p className="text-xs text-[#6B6560] pt-2 border-t border-[#E7E2D8]">
            {place.address}
            {place.hours ? ` · ${place.hours}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="w-full min-h-[48px] rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Đã sao chép địa chỉ tiếng Trung' : 'Sao chép địa chỉ tiếng Trung'}</span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <a
            href={amapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] px-3 py-2.5 text-sm font-medium text-[#1C1917] flex items-center justify-center gap-2 transition"
          >
            <span>Mở Amap</span>
            <ExternalLink className="w-4 h-4 text-[#15805B]" />
          </a>
          <a
            href={gmapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] px-3 py-2.5 text-sm font-medium text-[#1C1917] flex items-center justify-center gap-2 transition"
          >
            <span>Google Maps</span>
            <ExternalLink className="w-4 h-4 text-[#C8102E]" />
          </a>
        </div>
      </LingnanCard>
    </div>
  );
};
