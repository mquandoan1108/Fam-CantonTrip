import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Check, RefreshCw, WifiOff } from 'lucide-react';
import { formatCNY, formatCompactVND, formatDateTimeFullVN, formatVND } from '../lib/formatters';
import type { TripSettings } from '../types/trip';
import { LingnanCard } from './LingnanMotifs';

interface FxRateViewProps {
  settings: TripSettings;
  fxAutoSync: boolean;
  fxFetchState: 'idle' | 'fetching' | 'ok' | 'offline' | 'error';
  fxSource: string;
  fxLastCheckedAt: number;
  onToggleAutoSync: (enabled: boolean) => void;
  onSyncNow: () => Promise<void>;
  onUpdateRate: (newRate: number) => void;
}

export const FxRateView: React.FC<FxRateViewProps> = ({
  settings,
  fxAutoSync,
  fxFetchState,
  fxSource,
  fxLastCheckedAt,
  onToggleAutoSync,
  onSyncNow,
  onUpdateRate,
}) => {
  const [rateInput, setRateInput] = useState(String(settings.fxCnyVnd));
  const [savedNotice, setSavedNotice] = useState(false);
  const [calcCny, setCalcCny] = useState('100');
  const [countdownSec, setCountdownSec] = useState(30);

  useEffect(() => {
    setRateInput(String(settings.fxCnyVnd));
  }, [settings.fxCnyVnd]);

  useEffect(() => {
    if (!fxAutoSync) return;
    const updateCountdown = () => {
      if (!fxLastCheckedAt) {
        setCountdownSec(30);
        return;
      }
      const elapsed = Math.floor((Date.now() - fxLastCheckedAt) / 1000);
      const remaining = 30 - (elapsed % 30);
      setCountdownSec(remaining === 0 ? 30 : remaining);
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [fxAutoSync, fxLastCheckedAt]);

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(rateInput);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100_000) return;
    onToggleAutoSync(false);
    onUpdateRate(Math.round(parsed));
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const cnyNum = Number(calcCny) || 0;
  const activeRate = Number(rateInput) > 0 ? Number(rateInput) : settings.fxCnyVnd;

  return (
    <div className="space-y-4">
      <LingnanCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[#C8102E] font-medium">
              {fxAutoSync ? `Tỷ giá realtime · ${fxSource}` : 'Tỷ giá thủ công (offline)'}
            </p>
            <h2 className="font-serif-display text-2xl font-bold text-[#1C1917] mt-0.5">
              1 CNY = <span className="tabular-nums">{formatVND(settings.fxCnyVnd)}</span>
            </h2>
            <p className="text-xs text-[#6B6560] mt-1 tabular-nums">
              Cập nhật lúc {formatDateTimeFullVN(settings.fxUpdatedAt)}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F3EFE6] border border-[#E7E2D8]">
            <button
              type="button"
              onClick={() => onToggleAutoSync(true)}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                fxAutoSync
                  ? 'bg-[#15805B] text-white'
                  : 'text-[#6B6560] hover:text-[#1C1917]'
              }`}
            >
              Tự động 30s
            </button>
            <button
              type="button"
              onClick={() => onToggleAutoSync(false)}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                !fxAutoSync
                  ? 'bg-[#C8102E] text-white'
                  : 'text-[#6B6560] hover:text-[#1C1917]'
              }`}
            >
              Nhập tay
            </button>
          </div>
        </div>

        {/* Live 30s Sync Status Strip */}
        <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            {fxFetchState === 'offline' ? (
              <>
                <WifiOff className="w-4 h-4 text-[#C8102E] shrink-0" />
                <span className="text-[#991B1B]">
                  Đang ngoại tuyến · giữ nguyên tỷ giá đã lưu gần nhất
                </span>
              </>
            ) : fxFetchState === 'error' ? (
              <>
                <WifiOff className="w-4 h-4 text-[#B45309] shrink-0" />
                <span className="text-[#B45309]">
                  Không kết nối được nguồn tỷ giá · giữ tỷ giá hiện tại
                </span>
              </>
            ) : fxAutoSync ? (
              <>
                <RefreshCw
                  className={`w-4 h-4 text-[#15805B] shrink-0 ${
                    fxFetchState === 'fetching' ? 'animate-spin' : ''
                  }`}
                />
                <span className="text-[#15805B] font-medium tabular-nums">
                  {fxFetchState === 'fetching'
                    ? 'Đang lấy tỷ giá thời điểm thực...'
                    : `Tự động đồng bộ sau ${countdownSec} giây`}
                </span>
              </>
            ) : (
              <span className="text-[#6B6560]">
                Đang dùng tỷ giá cố định do bạn nhập tay
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => void onSyncNow()}
            disabled={fxFetchState === 'fetching'}
            className="min-h-[38px] px-3 rounded-lg bg-[#FFFFFF] hover:bg-[#F3EFE6] border border-[#E7E2D8] disabled:opacity-60 text-xs font-semibold text-[#1C1917] flex items-center gap-1.5 whitespace-nowrap transition"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#C8102E] ${
                fxFetchState === 'fetching' ? 'animate-spin' : ''
              }`}
            />
            <span>Đồng bộ ngay</span>
          </button>
        </div>

        {/* Manual Rate Override */}
        <form onSubmit={handleSaveManual} className="space-y-3 pt-1">
          <div>
            <label htmlFor="fx-input" className="block text-xs text-[#6B6560] mb-1">
              Hoặc nhập tay tỷ giá cố định (VND cho 1 CNY)
            </label>
            <div className="flex gap-2">
              <input
                id="fx-input"
                type="number"
                min={100}
                max={100000}
                step={10}
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                className="flex-1 min-h-[48px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3.5 text-base font-semibold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#C8102E] focus:bg-white"
              />
              <button
                type="submit"
                className="min-h-[48px] px-4 rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white text-sm font-semibold flex items-center gap-1.5 shrink-0 transition"
              >
                {savedNotice ? <Check className="w-4 h-4" /> : null}
                <span>{savedNotice ? 'Đã lưu' : 'Áp dụng tay'}</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-[#6B6560] leading-relaxed">
            Lưu ý: Mỗi khoản chi bằng CNY sẽ lưu cố định tỷ giá tại thời điểm nhập; khi mất mạng ở
            Trung Quốc, hệ thống tự giữ nguyên tỷ giá đồng bộ gần nhất.
          </p>
        </form>
      </LingnanCard>

      {/* Quick Offline Calculator */}
      <LingnanCard className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-[#15805B]" />
          <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
            Quy đổi nhanh khi đi mua sắm
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div>
            <label htmlFor="calc-cny" className="block text-xs text-[#6B6560] mb-1">
              Số tiền Nhân dân tệ (CNY)
            </label>
            <input
              id="calc-cny"
              type="number"
              step="any"
              value={calcCny}
              onChange={(e) => setCalcCny(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-base font-semibold tabular-nums text-[#1C1917] focus:outline-none focus:border-[#C8102E] focus:bg-white"
            />
          </div>
          <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
            <p className="text-xs text-[#15805B]">Tương đương ({formatCNY(cnyNum)})</p>
            <p className="text-xl font-bold tabular-nums text-[#15805B] mt-0.5">
              {formatCompactVND(cnyNum * activeRate)}
            </p>
          </div>
        </div>
      </LingnanCard>
    </div>
  );
};
