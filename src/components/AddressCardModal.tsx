import React, { useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { ThaiKanokCard } from './BangkokMotifs';

export interface AddressCardData {
  name: string;
  nameTh: string;
  address: string;
  addressTh: string;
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

  const textForDriver = [place.nameTh, place.addressTh].filter(Boolean).join(' — ');
  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${place.name} ${place.addressTh || place.address} Bangkok Thailand`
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Thẻ địa chỉ đưa tài xế"
    >
      <ThaiKanokCard className="w-full sm:max-w-lg rounded-b-none sm:rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#D4A437]">Thẻ địa chỉ đưa tài xế taxi / Grab</p>
            <h2 className="font-serif-display text-xl font-bold text-[#F8FAFC] mt-0.5">
              {place.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thẻ địa chỉ"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1C2B45] hover:bg-[#24324A] text-[#F8FAFC] flex items-center justify-center shrink-0 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* High-contrast white card kept intentionally for outdoor driver glare readability */}
        <div className="rounded-2xl bg-white text-black border border-[#E2E8F0] p-5 space-y-3 text-center">
          {place.nameTh && (
            <p className="font-thai text-2xl sm:text-3xl font-bold text-black select-all">
              {place.nameTh}
            </p>
          )}
          <p className="font-thai text-xl sm:text-2xl font-semibold text-black select-all">
            {place.addressTh || 'Chưa có địa chỉ tiếng Thái'}
          </p>
          <p className="text-xs text-black/70 pt-2 border-t border-black/15">
            {place.address}
            {place.hours ? ` · ${place.hours}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="w-full min-h-[48px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] font-semibold text-sm flex items-center justify-center gap-2 transition"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Đã sao chép địa chỉ tiếng Thái' : 'Sao chép địa chỉ tiếng Thái'}</span>
        </button>

        <a
          href={gmapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[44px] rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] px-3 py-2.5 text-sm font-medium text-[#F8FAFC] flex items-center justify-center gap-2 transition"
        >
          <span>Mở Google Maps</span>
          <ExternalLink className="w-4 h-4 text-[#D4A437]" />
        </a>
      </ThaiKanokCard>
    </div>
  );
};
