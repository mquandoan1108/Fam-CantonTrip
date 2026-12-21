import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Check, RefreshCw, WifiOff } from 'lucide-react';
import { formatTHB, formatCompactVND, formatDateTimeFullVN, formatVND } from '../lib/formatters';
import type { TripSettings } from '../types/trip';
import { ThaiKanokCard } from './BangkokMotifs';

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
  const [rateInput, setRateInput] = useState(String(settings.fxThbVnd));
  const [savedNotice, setSavedNotice] = useState(false);
  const [calcCny, setCalcCny] = useState('100');
  const [countdownSec, setCountdownSec] = useState(30);

  useEffect(() => {
    setRateInput(String(settings.fxThbVnd));
  }, [settings.fxThbVnd]);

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
  const activeRate = Number(rateInput) > 0 ? Number(rateInput) : settings.fxThbVnd;

  return (
    <div className="space-y-4">
      <ThaiKanokCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[#D4A437] font-medium">
              {fxAutoSync ? `Tỷ giá realtime · ${fxSource}` : 'Tỷ giá thủ công (offline)'}
            </p>
            <h2 className="font-serif-display text-2xl font-bold text-[#F8FAFC] mt-0.5">
              1 THB = <span className="tabular-nums">{formatVND(settings.fxThbVnd)}</span>
            </h2>
            <p className="text-xs text-[#94A3B8] mt-1 tabular-nums">
              Cập nhật lúc {formatDateTimeFullVN(settings.fxUpdatedAt)}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#1C2B45] border border-[#24324A]">
            <button
              type="button"
              onClick={() => onToggleAutoSync(true)}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                fxAutoSync
                  ? 'bg-[#2BA68A] text-[#0B1220]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Tự động 30s
            </button>
            <button
              type="button"
              onClick={() => onToggleAutoSync(false)}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                !fxAutoSync
                  ? 'bg-[#D4A437] text-[#0B1220]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Nhập tay
            </button>
          </div>
        </div>

        {/* Live 30s Sync Status Strip */}
        <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            {fxFetchState === 'offline' ? (
              <>
                <WifiOff className="w-4 h-4 text-[#D4A437] shrink-0" />
                <span className="text-[#FCA5A5]">
                  Đang ngoại tuyến · giữ nguyên tỷ giá đã lưu gần nhất
                </span>
              </>
            ) : fxFetchState === 'error' ? (
              <>
                <WifiOff className="w-4 h-4 text-[#FBBF24] shrink-0" />
                <span className="text-[#FBBF24]">
                  Không kết nối được nguồn tỷ giá · giữ tỷ giá hiện tại
                </span>
              </>
            ) : fxAutoSync ? (
              <>
                <RefreshCw
                  className={`w-4 h-4 text-[#2BA68A] shrink-0 ${
                    fxFetchState === 'fetching' ? 'animate-spin' : ''
                  }`}
                />
                <span className="text-[#2BA68A] font-medium tabular-nums">
                  {fxFetchState === 'fetching'
                    ? 'Đang lấy tỷ giá thời điểm thực...'
                    : `Tự động đồng bộ sau ${countdownSec} giây`}
                </span>
              </>
            ) : (
              <span className="text-[#94A3B8]">
                Đang dùng tỷ giá cố định do bạn nhập tay
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => void onSyncNow()}
            disabled={fxFetchState === 'fetching'}
            className="min-h-[38px] px-3 rounded-lg bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] disabled:opacity-60 text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5 whitespace-nowrap transition"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#D4A437] ${
                fxFetchState === 'fetching' ? 'animate-spin' : ''
              }`}
            />
            <span>Đồng bộ ngay</span>
          </button>
        </div>

        {/* Manual Rate Override */}
        <form onSubmit={handleSaveManual} className="space-y-3 pt-1">
          <div>
            <label htmlFor="fx-input" className="block text-xs text-[#94A3B8] mb-1">
              Hoặc nhập tay tỷ giá cố định (VND cho 1 THB · mặc định 800 ₫)
            </label>
            <div className="flex gap-2">
              <input
                id="fx-input"
                type="number"
                min={100}
                max={100000}
                step={5}
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                className="flex-1 min-h-[48px] rounded-xl bg-[#162238] border border-[#24324A] px-3.5 text-base font-semibold tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220]"
              />
              <button
                type="submit"
                className="min-h-[48px] px-4 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-sm font-semibold flex items-center gap-1.5 shrink-0 transition"
              >
                {savedNotice ? <Check className="w-4 h-4" /> : null}
                <span>{savedNotice ? 'Đã lưu' : 'Áp dụng tay'}</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Mỗi khoản chi bằng THB sẽ lưu cố định tỷ giá tại thời điểm nhập; khi mất mạng, hệ thống tự
            giữ nguyên tỷ giá gần nhất. Lưu ý: mang quá <strong className="text-[#F8FAFC]">50.000 THB</strong> tiền mặt vào Thái Lan phải khai hải quan.
          </p>
        </form>
      </ThaiKanokCard>

      {/* Quick Offline Calculator */}
      <ThaiKanokCard className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-[#2BA68A]" />
          <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
            Quy đổi nhanh khi đi mua sắm
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div>
            <label htmlFor="calc-cny" className="block text-xs text-[#94A3B8] mb-1">
              Số tiền Baht Thái (THB)
            </label>
            <input
              id="calc-cny"
              type="number"
              step="any"
              value={calcCny}
              onChange={(e) => setCalcCny(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-base font-semibold tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220]"
            />
          </div>
          <div className="rounded-xl bg-[#2BA68A]/15 border border-[#2BA68A]/45 p-3">
            <p className="text-xs text-[#2BA68A]">Tương đương ({formatTHB(cnyNum)})</p>
            <p className="text-xl font-bold tabular-nums text-[#2BA68A] mt-0.5">
              {formatCompactVND(cnyNum * activeRate)}
            </p>
          </div>
        </div>
      </ThaiKanokCard>
    </div>
  );
};
