import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Globe,
  Link2,
  LogOut,
  Plus,
  RotateCcw,
  Settings,
  ShieldAlert,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  DEFAULT_TRANSLATE_PROVIDERS,
  loadMyMemoryEmail,
  loadTranslateProviders,
  saveMyMemoryEmail,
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
import { ThaiKanokCard } from './BangkokMotifs';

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
  onSaveAzureSettings?: (enabled: boolean, key: string, region: string) => Promise<boolean>;
  onTranslateProvidersChanged?: () => void;
  onLogout: () => Promise<void>;
  migratingBangkok?: boolean;
  onMigrateToBangkok?: (options?: { resetExpenses?: boolean; resetNotes?: boolean }) => Promise<boolean>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  actor,
  userEmail,
  onUpdateSettings,
  onSaveAzureSettings,
  onTranslateProvidersChanged,
  onLogout,
  migratingBangkok,
  onMigrateToBangkok,
}) => {
  const [startDate, setStartDate] = useState(settings.startDate);
  const [budgetTarget, setBudgetTarget] = useState(String(settings.budgetTarget));
  const [budgetCap, setBudgetCap] = useState(String(settings.budgetCap));
  const [bkkResetNotes, setBkkResetNotes] = useState(true);
  const [bkkResetExpenses, setBkkResetExpenses] = useState(false);
  const [bkkDoneMsg, setBkkDoneMsg] = useState(false);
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
  const [myMemoryEmail, setMyMemoryEmail] = useState<string>(() => loadMyMemoryEmail());
  const [myMemoryEmailSaved, setMyMemoryEmailSaved] = useState(false);
  const [azurePanelOpen, setAzurePanelOpen] = useState(false);
  const [azureEnabled, setAzureEnabled] = useState(Boolean(settings.azureEnabled));
  const [azureKey, setAzureKey] = useState(settings.azureKey || '');
  const [azureRegion, setAzureRegion] = useState(settings.azureRegion || '');
  const [showAzureKey, setShowAzureKey] = useState(false);
  const [azureSaving, setAzureSaving] = useState(false);
  const [azureSaved, setAzureSaved] = useState(false);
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
    setAzureEnabled(Boolean(settings.azureEnabled));
    setAzureKey(settings.azureKey || '');
    setAzureRegion(settings.azureRegion || '');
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

  const handleSaveMyMemoryEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = saveMyMemoryEmail(myMemoryEmail);
    setMyMemoryEmail(clean);
    onTranslateProvidersChanged?.();
    setMyMemoryEmailSaved(true);
    setTimeout(() => setMyMemoryEmailSaved(false), 1800);
  };

  const handleSaveAzure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveAzureSettings || azureSaving) return;
    setAzureSaving(true);
    try {
      const ok = await onSaveAzureSettings(azureEnabled, azureKey, azureRegion);
      if (ok) {
        setAzureSaved(true);
        setTimeout(() => setAzureSaved(false), 1800);
      }
    } finally {
      setAzureSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <ThaiKanokCard className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#D4A437]" />
          <h2 className="font-serif-display text-xl font-bold text-[#F8FAFC]">
            Cài đặt chuyến đi
          </h2>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label htmlFor="set-start" className="block text-xs text-[#94A3B8] mb-1">
              Ngày khởi hành (Ngày 1 của lịch trình 5 ngày 4 đêm)
            </label>
            <input
              id="set-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="set-target" className="block text-xs text-[#94A3B8] mb-1">
                Ngân sách mục tiêu (mặc định {formatCompactVND(43_000_000)})
              </label>
              <input
                id="set-target"
                type="number"
                min={1000000}
                step={100000}
                value={budgetTarget}
                onChange={(e) => setBudgetTarget(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220]"
              />
            </div>
            <div>
              <label htmlFor="set-cap" className="block text-xs text-[#94A3B8] mb-1">
                Trần cứng cảnh báo đỏ (mặc định {formatCompactVND(45_000_000)})
              </label>
              <input
                id="set-cap"
                type="number"
                min={1000000}
                step={100000}
                value={budgetCap}
                onChange={(e) => setBudgetCap(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm tabular-nums text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            {saved && <Check className="w-4 h-4" />}
            <span>{saved ? 'Đã lưu cài đặt' : 'Lưu thay đổi'}</span>
          </button>
        </form>
      </ThaiKanokCard>

      {/* Editable Provider URL Templates */}
      <ThaiKanokCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-[#D4A437]" />
            <div>
              <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
                Mẫu URL nhà cung cấp (Tra cứu vé & KS)
              </h3>
              <p className="text-xs text-[#94A3B8]">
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
            className="min-h-[38px] px-3 rounded-lg bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục mặc định</span>
          </button>
        </div>

        <form onSubmit={handleSaveProviders} className="space-y-4">
          {/* Flight providers */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#F8FAFC]">
                Nhà cung cấp vé bay (placeholder: {'{from} {to} {depart} {return} {departYYMMDD} {returnYYMMDD} {adults}'})
              </p>
              <button
                type="button"
                onClick={() => addProviderItem('flight')}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#162238] border border-[#24324A] text-xs font-semibold text-[#D4A437] flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </div>

            <div className="space-y-2">
              {flightProviders.map((p, idx) => (
                <div
                  key={p.id}
                  className="rounded-xl bg-[#162238] border border-[#24324A] p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={p.name}
                      onChange={(e) => updateProviderItem('flight', idx, { name: e.target.value })}
                      placeholder="Tên nhà cung cấp"
                      className="flex-1 min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2.5 text-xs font-semibold text-[#F8FAFC]"
                    />
                    <select
                      value={p.mode}
                      onChange={(e) =>
                        updateProviderItem('flight', idx, {
                          mode: e.target.value === 'manual' ? 'manual' : 'prefill',
                        })
                      }
                      className="min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2 text-xs text-[#F8FAFC]"
                    >
                      <option value="prefill">Điền sẵn URL</option>
                      <option value="manual">Trang chủ + nhập tay</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeProviderItem('flight', idx)}
                      aria-label="Xóa nhà cung cấp"
                      className="min-w-[38px] min-h-[38px] rounded-lg text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center"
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
                    className="w-full min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2.5 text-xs font-mono text-[#F8FAFC]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Hotel providers */}
          <div className="space-y-2 pt-2 border-t border-[#24324A]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#F8FAFC]">
                Nhà cung cấp khách sạn (placeholder: {'{checkin} {checkout} {adults}'})
              </p>
              <button
                type="button"
                onClick={() => addProviderItem('hotel')}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#162238] border border-[#24324A] text-xs font-semibold text-[#D4A437] flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </div>

            <div className="space-y-2">
              {hotelProviders.map((p, idx) => (
                <div
                  key={p.id}
                  className="rounded-xl bg-[#162238] border border-[#24324A] p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={p.name}
                      onChange={(e) => updateProviderItem('hotel', idx, { name: e.target.value })}
                      placeholder="Tên nhà cung cấp"
                      className="flex-1 min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2.5 text-xs font-semibold text-[#F8FAFC]"
                    />
                    <select
                      value={p.mode}
                      onChange={(e) =>
                        updateProviderItem('hotel', idx, {
                          mode: e.target.value === 'manual' ? 'manual' : 'prefill',
                        })
                      }
                      className="min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2 text-xs text-[#F8FAFC]"
                    >
                      <option value="prefill">Điền sẵn URL</option>
                      <option value="manual">Trang chung + nhập tay</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeProviderItem('hotel', idx)}
                      aria-label="Xóa nhà cung cấp"
                      className="min-w-[38px] min-h-[38px] rounded-lg text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center"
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
                    className="w-full min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2.5 text-xs font-mono text-[#F8FAFC]"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#2BA68A] hover:bg-[#239077] text-[#0B1220] font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            {providersSaved && <Check className="w-4 h-4" />}
            <span>{providersSaved ? 'Đã lưu danh sách nhà cung cấp' : 'Lưu mẫu URL nhà cung cấp'}</span>
          </button>
        </form>
      </ThaiKanokCard>

      {/* Editable External Translation Tools (Module 13, localStorage) */}
      <ThaiKanokCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#D4A437]" />
            <div>
              <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
                Mẫu URL công cụ dịch (Giao tiếp Tab 3)
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Placeholder: {'{text} {sl} {tl}'}. Các link mặc định là mẫu – hãy thử link; lưu ngoại tuyến trên thiết bị.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addTranslateItem}
              className="min-h-[38px] px-3 rounded-lg bg-[#162238] border border-[#24324A] text-xs font-semibold text-[#D4A437] flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm</span>
            </button>
            <button
              type="button"
              onClick={() => setTranslateProviders(DEFAULT_TRANSLATE_PROVIDERS)}
              className="min-h-[38px] px-3 rounded-lg bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center gap-1.5"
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
              className="rounded-xl bg-[#162238] border border-[#24324A] p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={p.name}
                  onChange={(e) => updateTranslateItem(idx, { name: e.target.value })}
                  placeholder="Tên công cụ dịch"
                  className="flex-1 min-w-[140px] min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2.5 text-xs font-semibold text-[#F8FAFC]"
                />
                <select
                  value={p.mode}
                  onChange={(e) =>
                    updateTranslateItem(idx, {
                      mode: e.target.value === 'manual' ? 'manual' : 'prefill',
                    })
                  }
                  className="min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2 text-xs text-[#F8FAFC]"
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
                  className="min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2 text-xs text-[#F8FAFC]"
                >
                  <option value="zh-CN">zh-CN</option>
                  <option value="zh-Hans">zh-Hans</option>
                </select>
                <button
                  type="button"
                  onClick={() => removeTranslateItem(idx)}
                  aria-label="Xóa công cụ dịch"
                  className="min-w-[38px] min-h-[38px] rounded-lg text-[#94A3B8] hover:text-[#F87171] flex items-center justify-center"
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
                className="w-full min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2.5 text-xs font-mono text-[#F8FAFC]"
              />
            </div>
          ))}

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#2BA68A] hover:bg-[#239077] text-[#0B1220] font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            {translateProvidersSaved && <Check className="w-4 h-4" />}
            <span>{translateProvidersSaved ? 'Đã lưu công cụ dịch' : 'Lưu mẫu URL công cụ dịch'}</span>
          </button>
        </form>

        {/* Optional MyMemory email (localStorage only, NOT sent to Firestore) */}
        <form
          onSubmit={handleSaveMyMemoryEmail}
          className="pt-3 border-t border-[#24324A] space-y-2"
        >
          <label htmlFor="set-mymemory-email" className="block text-xs font-semibold text-[#F8FAFC]">
            Email MyMemory (tùy chọn, mặc định để trống)
          </label>
          <p className="text-[11px] text-[#94A3B8]">
            Chỉ lưu trên trình duyệt của thiết bị này (không lưu Firestore). Có email hợp lệ sẽ tăng hạn mức MyMemory từ 5.000 lên 50.000 ký tự/ngày.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              id="set-mymemory-email"
              type="email"
              maxLength={120}
              value={myMemoryEmail}
              onChange={(e) => setMyMemoryEmail(e.target.value)}
              placeholder="Để trống nếu không cần (vd: name@example.com)"
              className="flex-1 min-w-[200px] min-h-[40px] rounded-lg bg-[#162238] border border-[#24324A] px-3 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220]"
            />
            <button
              type="submit"
              className="min-h-[40px] px-3.5 rounded-lg bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5"
            >
              {myMemoryEmailSaved && <Check className="w-3.5 h-3.5 text-[#2BA68A]" />}
              <span>{myMemoryEmailSaved ? 'Đã lưu' : 'Lưu email'}</span>
            </button>
          </div>
        </form>

        {/* Collapsed-by-default Advanced: Azure Translator F0 */}
        <div className="pt-3 border-t border-[#24324A] space-y-3">
          <button
            type="button"
            onClick={() => setAzurePanelOpen((v) => !v)}
            aria-expanded={azurePanelOpen}
            className="w-full flex items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FBBF24] shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  Nâng cao: Azure Translator (tùy chọn, tắt mặc định)
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  Trạng thái hiện tại: {azureEnabled ? 'Đang bật' : 'Đang tắt'}
                </p>
              </div>
            </div>
            {azurePanelOpen ? (
              <ChevronUp className="w-4 h-4 text-[#94A3B8] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#94A3B8] shrink-0" />
            )}
          </button>

          {azurePanelOpen && (
            <form onSubmit={handleSaveAzure} className="rounded-xl bg-[#162238] border border-[#24324A] p-3.5 space-y-3">
              <div
                role="note"
                className="rounded-lg bg-[#D97706]/15 border border-[#D97706]/45 px-3 py-2 text-[11px] text-[#FDE68A] flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FBBF24]" />
                <span>
                  Chỉ dùng khóa của gói F0 (miễn phí, 2 triệu ký tự/tháng). Gói S1 bị tính tiền. Hãy bật cảnh báo chi phí trong Azure trước khi dùng.
                </span>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={azureEnabled}
                  onChange={(e) => setAzureEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#D4A437] rounded"
                />
                <span>Bật Azure Translator F0 (khi lỗi sẽ tự quay về MyMemory)</span>
              </label>

              <div className="space-y-2">
                <div>
                  <label htmlFor="set-azure-key" className="block text-[11px] text-[#94A3B8] mb-1">
                    Azure Key (F0)
                  </label>
                  <div className="relative">
                    <input
                      id="set-azure-key"
                      type={showAzureKey ? 'text' : 'password'}
                      maxLength={200}
                      autoComplete="off"
                      value={azureKey}
                      onChange={(e) => setAzureKey(e.target.value)}
                      placeholder="Nhập khóa Azure Translator F0..."
                      className="w-full min-h-[40px] rounded-lg bg-[#162238] border border-[#24324A] pl-3 pr-10 text-xs font-mono text-[#F8FAFC]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAzureKey((v) => !v)}
                      aria-label={showAzureKey ? 'Ẩn khóa' : 'Hiện khóa'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#94A3B8]"
                    >
                      {showAzureKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="set-azure-region" className="block text-[11px] text-[#94A3B8] mb-1">
                    Region (ví dụ: eastasia, southeastasia)
                  </label>
                  <input
                    id="set-azure-region"
                    type="text"
                    maxLength={60}
                    value={azureRegion}
                    onChange={(e) => setAzureRegion(e.target.value)}
                    placeholder="eastasia"
                    className="w-full min-h-[40px] rounded-lg bg-[#162238] border border-[#24324A] px-3 text-xs font-mono text-[#F8FAFC]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={azureSaving}
                className="min-h-[40px] px-4 rounded-lg bg-[#1C2B45] hover:bg-[#24324A] border border-[#2F415E] disabled:opacity-50 text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5"
              >
                {azureSaved && <Check className="w-3.5 h-3.5" />}
                <span>
                  {azureSaving
                    ? 'Đang lưu...'
                    : azureSaved
                      ? 'Đã lưu cài đặt Azure F0'
                      : 'Lưu cài đặt Azure F0'}
                </span>
              </button>
            </form>
          )}
        </div>
      </ThaiKanokCard>

      {/* Bangkok 2027 Seed Migration */}
      {onMigrateToBangkok && (
        <ThaiKanokCard className="p-5 space-y-3">
          <div>
            <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
              Dữ liệu chuyến đi Bangkok (21–25/4/2027)
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
              Ghi đè lịch trình 5 ngày, 11 địa điểm tiếng Thái, bảng ngân sách 25 tr / trần 30 tr, tỷ giá mặc định 1 THB = 800 ₫, Eleven Hotel và 12 mục checklist theo file kế hoạch Bangkok.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-[#CBD5E1]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bkkResetNotes}
                onChange={(e) => setBkkResetNotes(e.target.checked)}
                className="w-4 h-4 accent-[#D4A437] rounded"
              />
              <span>Ghi đè ghi chú bằng mẹo Bangkok</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bkkResetExpenses}
                onChange={(e) => setBkkResetExpenses(e.target.checked)}
                className="w-4 h-4 accent-[#D4A437] rounded"
              />
              <span>Xóa sạch chi tiêu cũ</span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={migratingBangkok}
              onClick={async () => {
                setBkkDoneMsg(false);
                const ok = await onMigrateToBangkok({
                  resetNotes: bkkResetNotes,
                  resetExpenses: bkkResetExpenses,
                });
                if (ok) setBkkDoneMsg(true);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] disabled:opacity-60 text-[#0B1220] text-xs font-semibold flex items-center gap-2 transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{migratingBangkok ? 'Đang cập nhật...' : 'Cập nhật / Khôi phục dữ liệu Bangkok'}</span>
            </button>
            {bkkDoneMsg && (
              <span className="text-xs font-medium text-[#2BA68A]">
                Đã đồng bộ xong dữ liệu Bangkok!
              </span>
            )}
          </div>
        </ThaiKanokCard>
      )}

      {/* PWA Install & Offline Status */}
      <ThaiKanokCard className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-[#2BA68A]" />
          <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
            Cài đặt ứng dụng & Ngoại tuyến
          </h3>
        </div>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          Dữ liệu chuyến đi được lưu tự động trên thiết bị qua Firestore IndexedDB đa tab. Để mở
          nhanh không cần mạng khi ở Bangkok, bạn có thể cài ứng dụng lên màn hình chính.
        </p>

        {isInstalled ? (
          <p className="text-xs text-[#2BA68A] font-medium">
            Ứng dụng đang chạy ở chế độ cài đặt độc lập (Standalone PWA).
          </p>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={() => void install()}
            className="min-h-[44px] px-4 rounded-xl bg-[#2BA68A] hover:bg-[#239077] text-[#0B1220] font-semibold text-xs flex items-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Cài đặt lên màn hình chính</span>
          </button>
        ) : isIOS ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowIOSGuide((v) => !v)}
              className="min-h-[44px] px-4 rounded-xl bg-[#162238] border border-[#24324A] text-xs font-semibold text-[#D4A437]"
            >
              Hướng dẫn cài trên iPhone / iPad
            </button>
            {showIOSGuide && (
              <p className="text-xs text-[#94A3B8] rounded-xl bg-[#162238] p-3 border border-[#24324A] leading-relaxed">
                1. Nhấn nút Chia sẻ (Share) trên thanh Safari.
                <br />
                2. Chọn &ldquo;Thêm vào MH chính&rdquo; (Add to Home Screen).
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-[#94A3B8]">
            Nếu đang mở trong khung xem trước iframe, trình duyệt có thể ẩn nút cài đặt tự động.
            Mở URL ứng dụng trực tiếp trên Chrome/Safari di động để cài PWA đầy đủ.
          </p>
        )}
      </ThaiKanokCard>

      {/* Account Info & Logout */}
      <ThaiKanokCard className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#94A3B8]">Đang đăng nhập với tư cách</p>
          <p className="text-sm font-semibold text-[#F8FAFC] mt-0.5">
            {ACTOR_NAMES[actor]} · {userEmail}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="min-h-[44px] px-4 rounded-xl bg-[#162238] hover:bg-[#D4A437] hover:text-[#0B1220] border border-[#24324A] text-xs font-semibold text-[#F8FAFC] flex items-center gap-2 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Đăng xuất</span>
        </button>
      </ThaiKanokCard>
    </div>
  );
};
