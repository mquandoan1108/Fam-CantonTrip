import React, { useState } from 'react';
import { Check, Download, LogOut, Settings, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { formatCompactVND, formatDateVN } from '../lib/formatters';
import { ACTOR_NAMES, type ActorId, type TripSettings } from '../types/trip';
import { LingnanCard } from './LingnanMotifs';

interface SettingsViewProps {
  settings: TripSettings;
  actor: ActorId;
  userEmail: string;
  onUpdateSettings: (
    patch: Partial<Pick<TripSettings, 'startDate' | 'budgetTarget' | 'budgetCap'>>,
    logSummary: string
  ) => void;
  onLogout: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  actor,
  userEmail,
  onUpdateSettings,
  onLogout,
}) => {
  const [startDate, setStartDate] = useState(settings.startDate);
  const [budgetTarget, setBudgetTarget] = useState(String(settings.budgetTarget));
  const [budgetCap, setBudgetCap] = useState(String(settings.budgetCap));
  const [saved, setSaved] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Math.max(1_000_000, Number(budgetTarget) || 43_000_000);
    const cap = Math.max(target, Number(budgetCap) || 45_000_000);
    onUpdateSettings(
      {
        startDate,
        budgetTarget: target,
        budgetCap: cap,
      },
      `Cập nhật ngày khởi hành (${formatDateVN(startDate)}) và ngân sách`
    );
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-4">
      <LingnanCard className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#C8102E]" />
          <h2 className="font-serif-display text-xl font-bold text-[#1C1917]">
            Cài đặt chuyến đi
          </h2>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label htmlFor="set-start" className="block text-xs text-[#6B6560] mb-1">
              Ngày khởi hành (Ngày 1 của lịch trình 5 ngày 4 đêm)
            </label>
            <input
              id="set-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="set-target" className="block text-xs text-[#6B6560] mb-1">
                Ngân sách mục tiêu (mặc định {formatCompactVND(43_000_000)})
              </label>
              <input
                id="set-target"
                type="number"
                min={1000000}
                step={100000}
                value={budgetTarget}
                onChange={(e) => setBudgetTarget(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm tabular-nums text-[#1C1917] focus:outline-none focus:border-[#C8102E] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="set-cap" className="block text-xs text-[#6B6560] mb-1">
                Trần cứng cảnh báo đỏ (mặc định {formatCompactVND(45_000_000)})
              </label>
              <input
                id="set-cap"
                type="number"
                min={1000000}
                step={100000}
                value={budgetCap}
                onChange={(e) => setBudgetCap(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm tabular-nums text-[#1C1917] focus:outline-none focus:border-[#C8102E] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            {saved && <Check className="w-4 h-4" />}
            <span>{saved ? 'Đã lưu cài đặt' : 'Lưu thay đổi'}</span>
          </button>
        </form>
      </LingnanCard>

      {/* PWA Install & Offline Status */}
      <LingnanCard className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-[#15805B]" />
          <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
            Cài đặt ứng dụng & Ngoại tuyến
          </h3>
        </div>
        <p className="text-xs text-[#6B6560] leading-relaxed">
          Dữ liệu chuyến đi được lưu tự động trên thiết bị qua Firestore IndexedDB đa tab. Để mở
          nhanh không cần mạng khi ở Trung Quốc, bạn có thể cài ứng dụng lên màn hình chính.
        </p>

        {isInstalled ? (
          <p className="text-xs text-[#15805B] font-medium">
            Ứng dụng đang chạy ở chế độ cài đặt độc lập (Standalone PWA).
          </p>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={() => void install()}
            className="min-h-[44px] px-4 rounded-xl bg-[#15805B] hover:bg-[#11694B] text-white font-semibold text-xs flex items-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Cài đặt lên màn hình chính</span>
          </button>
        ) : isIOS ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowIOSGuide((v) => !v)}
              className="min-h-[44px] px-4 rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] text-xs font-semibold text-[#C8102E]"
            >
              Hướng dẫn cài trên iPhone / iPad
            </button>
            {showIOSGuide && (
              <p className="text-xs text-[#6B6560] rounded-xl bg-[#FAF8F5] p-3 border border-[#E7E2D8] leading-relaxed">
                1. Nhấn nút Chia sẻ (Share) trên thanh Safari.
                <br />
                2. Chọn &ldquo;Thêm vào MH chính&rdquo; (Add to Home Screen).
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-[#6B6560]">
            Nếu đang mở trong khung xem trước iframe, trình duyệt có thể ẩn nút cài đặt tự động.
            Mở URL ứng dụng trực tiếp trên Chrome/Safari di động để cài PWA đầy đủ.
          </p>
        )}
      </LingnanCard>

      {/* Account Info & Logout */}
      <LingnanCard className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#6B6560]">Đang đăng nhập với tư cách</p>
          <p className="text-sm font-semibold text-[#1C1917] mt-0.5">
            {ACTOR_NAMES[actor]} · {userEmail}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="min-h-[44px] px-4 rounded-xl bg-[#FAF8F5] hover:bg-[#C8102E] hover:text-white border border-[#E7E2D8] text-xs font-semibold text-[#1C1917] flex items-center gap-2 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Đăng xuất</span>
        </button>
      </LingnanCard>
    </div>
  );
};
