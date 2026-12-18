import React, { useEffect, useState } from 'react';
import { Check, Download, Globe, Link2, LogOut, Plus, RotateCcw, Settings, Smartphone, Trash2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  DEFAULT_TRANSLATE_PROVIDERS,
  loadTranslateProviders,
  saveTranslateProviders,
} from '../lib/communicateHelpers';
import { formatCompactVND, formatDateVN } from '../lib/formatters';
import { DEFAULT_FLIGHT_PROVIDERS, DEFAULT_HOTEL_PROVIDERS } from '../lib/seedData';
import {
  ACTOR_NAMES,
  type ActorId,
  type ProviderTemplate,
  type TranslateProviderTemplate,
  type TripSettings,
} from '../types/trip';
import { LingnanCard } from './LingnanMotifs';

interface SettingsViewProps {
  settings: TripSettings;
  actor: ActorId;
  userEmail: string;
  onUpdateSettings: (
    patch: Partial<
      Pick<TripSettings, 'startDate' | 'budgetTarget' | 'budgetCap' | 'flightProviders' | 'hotelProviders'>
    >,
    logSummary: string
  ) => void;
  onTranslateProvidersChanged?: () => void;
  onLogout: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  actor,
  userEmail,
  onUpdateSettings,
  onTranslateProvidersChanged,
  onLogout,
}) => {
  const [startDate, setStartDate] = useState(settings.startDate);
  const [budgetTarget, setBudgetTarget] = useState(String(settings.budgetTarget));
  const [budgetCap, setBudgetCap] = useState(String(settings.budgetCap));
  const [flightProviders, setFlightProviders] = useState<ProviderTemplate[]>(
    settings.flightProviders && settings.flightProviders.length > 0
      ? settings.flightProviders
      : DEFAULT_FLIGHT_PROVIDERS
  );
  const [hotelProviders, setHotelProviders] = useState<ProviderTemplate[]>(
    settings.hotelProviders && settings.hotelProviders.length > 0
      ? settings.hotelProviders
      : DEFAULT_HOTEL_PROVIDERS
  );
  const [translateProviders, setTranslateProviders] = useState<TranslateProviderTemplate[]>(
    () => loadTranslateProviders()
  );
  const [saved, setSaved] = useState(false);
  const [providersSaved, setProvidersSaved] = useState(false);
  const [translateProvidersSaved, setTranslateProvidersSaved] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    setStartDate(settings.startDate);
    setBudgetTarget(String(settings.budgetTarget));
    setBudgetCap(String(settings.budgetCap));
    if (settings.flightProviders && settings.flightProviders.length > 0) {
      setFlightProviders(settings.flightProviders);
    }
    if (settings.hotelProviders && settings.hotelProviders.length > 0) {
      setHotelProviders(settings.hotelProviders);
    }
  }, [settings]);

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

  const handleSaveProviders = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(
      {
        flightProviders,
        hotelProviders,
      },
      'Cập nhật danh sách URL nhà cung cấp tra cứu vé & khách sạn'
    );
    setProvidersSaved(true);
    setTimeout(() => setProvidersSaved(false), 1800);
  };

  const updateProviderItem = (
    kind: 'flight' | 'hotel',
    idx: number,
    patch: Partial<ProviderTemplate>
  ) => {
    const setter = kind === 'flight' ? setFlightProviders : setHotelProviders;
    setter((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const addProviderItem = (kind: 'flight' | 'hotel') => {
    const setter = kind === 'flight' ? setFlightProviders : setHotelProviders;
    setter((prev) => {
      if (prev.length >= 15) return prev;
      return [
        ...prev,
        {
          id: `prov_${Date.now().toString(36)}`,
          name: 'Nhà cung cấp mới',
          urlTemplate: 'https://',
          mode: 'prefill',
        },
      ];
    });
  };

  const removeProviderItem = (kind: 'flight' | 'hotel', idx: number) => {
    const setter = kind === 'flight' ? setFlightProviders : setHotelProviders;
    setter((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveTranslateProviders = (e: React.FormEvent) => {
    e.preventDefault();
    const savedList = saveTranslateProviders(translateProviders);
    setTranslateProviders(savedList);
    onTranslateProvidersChanged?.();
    setTranslateProvidersSaved(true);
    setTimeout(() => setTranslateProvidersSaved(false), 1800);
  };

  const updateTranslateItem = (idx: number, patch: Partial<TranslateProviderTemplate>) => {
    setTranslateProviders((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const addTranslateItem = () => {
    setTranslateProviders((prev) => {
      if (prev.length >= 15) return prev;
      return [
        ...prev,
        {
          id: `tr_${Date.now().toString(36)}`,
          name: 'Công cụ dịch mới',
          urlTemplate: 'https://',
          mode: 'prefill',
          zhCode: 'zh-CN',
        },
      ];
    });
  };

  const removeTranslateItem = (idx: number) => {
    setTranslateProviders((prev) => prev.filter((_, i) => i !== idx));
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

      {/* Editable Provider URL Templates */}
      <LingnanCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-[#C8102E]" />
            <div>
              <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
                Mẫu URL nhà cung cấp (Tra cứu vé & KS)
              </h3>
              <p className="text-xs text-[#6B6560]">
                Các URL mặc định là mẫu – hãy thử link; có thể chỉnh sửa và đồng bộ giữa Quân & Vy.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setFlightProviders(DEFAULT_FLIGHT_PROVIDERS);
              setHotelProviders(DEFAULT_HOTEL_PROVIDERS);
            }}
            className="min-h-[38px] px-3 rounded-lg bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục mặc định</span>
          </button>
        </div>

        <form onSubmit={handleSaveProviders} className="space-y-4">
          {/* Flight providers */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#1C1917]">
                Nhà cung cấp vé bay (placeholder: {'{from} {to} {depart} {return} {departYYMMDD} {returnYYMMDD} {adults}'})
              </p>
              <button
                type="button"
                onClick={() => addProviderItem('flight')}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#FAF8F5] border border-[#E7E2D8] text-xs font-semibold text-[#C8102E] flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </div>

            <div className="space-y-2">
              {flightProviders.map((p, idx) => (
                <div
                  key={p.id}
                  className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={p.name}
                      onChange={(e) => updateProviderItem('flight', idx, { name: e.target.value })}
                      placeholder="Tên nhà cung cấp"
                      className="flex-1 min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2.5 text-xs font-semibold text-[#1C1917]"
                    />
                    <select
                      value={p.mode}
                      onChange={(e) =>
                        updateProviderItem('flight', idx, {
                          mode: e.target.value === 'manual' ? 'manual' : 'prefill',
                        })
                      }
                      className="min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2 text-xs text-[#1C1917]"
                    >
                      <option value="prefill">Điền sẵn URL</option>
                      <option value="manual">Trang chủ + nhập tay</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeProviderItem('flight', idx)}
                      aria-label="Xóa nhà cung cấp"
                      className="min-w-[38px] min-h-[38px] rounded-lg text-[#6B6560] hover:text-[#C8102E] flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={400}
                    value={p.urlTemplate}
                    onChange={(e) => updateProviderItem('flight', idx, { urlTemplate: e.target.value })}
                    placeholder="https://..."
                    className="w-full min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2.5 text-xs font-mono text-[#1C1917]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Hotel providers */}
          <div className="space-y-2 pt-2 border-t border-[#E7E2D8]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#1C1917]">
                Nhà cung cấp khách sạn (placeholder: {'{checkin} {checkout} {adults}'})
              </p>
              <button
                type="button"
                onClick={() => addProviderItem('hotel')}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#FAF8F5] border border-[#E7E2D8] text-xs font-semibold text-[#C8102E] flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </div>

            <div className="space-y-2">
              {hotelProviders.map((p, idx) => (
                <div
                  key={p.id}
                  className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={p.name}
                      onChange={(e) => updateProviderItem('hotel', idx, { name: e.target.value })}
                      placeholder="Tên nhà cung cấp"
                      className="flex-1 min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2.5 text-xs font-semibold text-[#1C1917]"
                    />
                    <select
                      value={p.mode}
                      onChange={(e) =>
                        updateProviderItem('hotel', idx, {
                          mode: e.target.value === 'manual' ? 'manual' : 'prefill',
                        })
                      }
                      className="min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2 text-xs text-[#1C1917]"
                    >
                      <option value="prefill">Điền sẵn URL</option>
                      <option value="manual">Trang chung + nhập tay</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeProviderItem('hotel', idx)}
                      aria-label="Xóa nhà cung cấp"
                      className="min-w-[38px] min-h-[38px] rounded-lg text-[#6B6560] hover:text-[#C8102E] flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={400}
                    value={p.urlTemplate}
                    onChange={(e) => updateProviderItem('hotel', idx, { urlTemplate: e.target.value })}
                    placeholder="https://..."
                    className="w-full min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2.5 text-xs font-mono text-[#1C1917]"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15805B] hover:bg-[#11694B] text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            {providersSaved && <Check className="w-4 h-4" />}
            <span>{providersSaved ? 'Đã lưu danh sách nhà cung cấp' : 'Lưu mẫu URL nhà cung cấp'}</span>
          </button>
        </form>
      </LingnanCard>

      {/* Editable External Translation Tools (Module 13, localStorage) */}
      <LingnanCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#C8102E]" />
            <div>
              <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
                Mẫu URL công cụ dịch (Giao tiếp Tab 3)
              </h3>
              <p className="text-xs text-[#6B6560]">
                Placeholder: {'{text} {sl} {tl}'}. Các link mặc định là mẫu – hãy thử link; lưu ngoại tuyến trên thiết bị.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addTranslateItem}
              className="min-h-[38px] px-3 rounded-lg bg-[#FAF8F5] border border-[#E7E2D8] text-xs font-semibold text-[#C8102E] flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm</span>
            </button>
            <button
              type="button"
              onClick={() => setTranslateProviders(DEFAULT_TRANSLATE_PROVIDERS)}
              className="min-h-[38px] px-3 rounded-lg bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Mặc định</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveTranslateProviders} className="space-y-2.5">
          {translateProviders.map((p, idx) => (
            <div
              key={p.id}
              className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={p.name}
                  onChange={(e) => updateTranslateItem(idx, { name: e.target.value })}
                  placeholder="Tên công cụ dịch"
                  className="flex-1 min-w-[140px] min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2.5 text-xs font-semibold text-[#1C1917]"
                />
                <select
                  value={p.mode}
                  onChange={(e) =>
                    updateTranslateItem(idx, {
                      mode: e.target.value === 'manual' ? 'manual' : 'prefill',
                    })
                  }
                  className="min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2 text-xs text-[#1C1917]"
                >
                  <option value="prefill">Điền sẵn URL</option>
                  <option value="manual">Trang chủ + dán tay</option>
                </select>
                <select
                  value={p.zhCode || 'zh-CN'}
                  onChange={(e) =>
                    updateTranslateItem(idx, {
                      zhCode: e.target.value === 'zh-Hans' ? 'zh-Hans' : 'zh-CN',
                    })
                  }
                  className="min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2 text-xs text-[#1C1917]"
                >
                  <option value="zh-CN">zh-CN</option>
                  <option value="zh-Hans">zh-Hans</option>
                </select>
                <button
                  type="button"
                  onClick={() => removeTranslateItem(idx)}
                  aria-label="Xóa công cụ dịch"
                  className="min-w-[38px] min-h-[38px] rounded-lg text-[#6B6560] hover:text-[#C8102E] flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                maxLength={400}
                value={p.urlTemplate}
                onChange={(e) => updateTranslateItem(idx, { urlTemplate: e.target.value })}
                placeholder="https://..."
                className="w-full min-h-[38px] rounded-lg bg-white border border-[#E7E2D8] px-2.5 text-xs font-mono text-[#1C1917]"
              />
            </div>
          ))}

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15805B] hover:bg-[#11694B] text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            {translateProvidersSaved && <Check className="w-4 h-4" />}
            <span>{translateProvidersSaved ? 'Đã lưu công cụ dịch' : 'Lưu mẫu URL công cụ dịch'}</span>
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
