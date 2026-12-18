import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Maximize2,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildTranslateProviderUrl,
  COMM_CATEGORIES,
  COMM_CATEGORY_MAP,
  loadFavoritePhraseIds,
  loadTranslateProviders,
  mergePhraseSources,
  normalizeSearchText,
  SAFETY_WARNING_TEXT,
  saveFavoritePhraseIds,
} from '../lib/communicateHelpers';
import type {
  CommCategoryKey,
  MergedPhraseItem,
  ModuleId,
  TranslateProviderTemplate,
  UserPhrase,
} from '../types/trip';
import { LingnanCard } from './LingnanMotifs';

export type CommunicateTab = 'phrases' | 'conversation' | 'tools';

interface CommunicateViewProps {
  mode?: 'page' | 'sheet';
  isOnline: boolean;
  customPhrases: UserPhrase[];
  onAddCustomPhrase: (
    data: Omit<UserPhrase, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>
  ) => void;
  onDeleteCustomPhrase: (phrase: UserPhrase) => void;
  onCloseSheet?: () => void;
  onNavigate?: (module: ModuleId) => void;
  translateProvidersVersion?: number;
}

export const CommunicateView: React.FC<CommunicateViewProps> = ({
  mode = 'page',
  isOnline,
  customPhrases,
  onAddCustomPhrase,
  onDeleteCustomPhrase,
  onCloseSheet,
  onNavigate,
  translateProvidersVersion = 0,
}) => {
  const [activeTab, setActiveTab] = useState<CommunicateTab>('phrases');
  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'starred' | CommCategoryKey>('all');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoritePhraseIds());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Fullscreen "Đưa cho người bản xứ xem" overlay (pure white bg + black text)
  const [cardDisplay, setCardDisplay] = useState<{
    zh: string;
    pinyin?: string;
    vi?: string;
  } | null>(null);

  // Custom phrase form
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [newVi, setNewVi] = useState('');
  const [newZh, setNewZh] = useState('');
  const [newPinyin, setNewPinyin] = useState('');
  const [newCategory, setNewCategory] = useState<CommCategoryKey>('greetings');

  // Tab 2: Conversation (session-only memory, NEVER saved to Firestore)
  const allMergedPhrases = useMemo(
    () => mergePhraseSources(customPhrases),
    [customPhrases]
  );

  const [selectedPhraseId, setSelectedPhraseId] = useState<string>('pb_g01');
  const [localReply, setLocalReply] = useState('');
  const [replyCopied, setReplyCopied] = useState(false);

  // Tab 3: External Translation Tools
  const [translateText, setTranslateText] = useState('');
  const [direction, setDirection] = useState<'vi-zh' | 'zh-vi'>('vi-zh');
  const [translateCopied, setTranslateCopied] = useState(false);
  const [offlineMsg, setOfflineMsg] = useState<string | null>(null);
  const [prepDismissed, setPrepDismissed] = useState(false);

  const translateProviders: TranslateProviderTemplate[] = useMemo(
    () => loadTranslateProviders(),
    // Re-read from localStorage whenever sheet/page updates or Settings increments version
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [translateProvidersVersion, activeTab]
  );

  const selectedPhrase: MergedPhraseItem = useMemo(() => {
    return (
      allMergedPhrases.find((p) => p.id === selectedPhraseId) ??
      allMergedPhrases[0] ?? {
        id: 'fallback_hello',
        vi: 'Xin chào',
        zh: '你好',
        pinyin: 'nǐ hǎo',
        category: 'greetings',
        source: 'bank',
      }
    );
  }, [allMergedPhrases, selectedPhraseId]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const filteredPhrases = useMemo(() => {
    const q = normalizeSearchText(searchText);
    return allMergedPhrases.filter((item) => {
      if (categoryFilter === 'starred' && !favoriteSet.has(item.id)) return false;
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'starred' &&
        item.category !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      const viNorm = normalizeSearchText(item.vi);
      const pyNorm = normalizeSearchText(item.pinyin);
      const zhRaw = (item.zh || '').toLowerCase();
      return viNorm.includes(q) || pyNorm.includes(q) || zhRaw.includes(q);
    });
  }, [allMergedPhrases, categoryFilter, favoriteSet, searchText]);

  const toggleStar = (id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveFavoritePhraseIds(next);
      return next;
    });
  };

  const handleCopyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCreatePhrase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVi.trim() || !newZh.trim()) return;
    onAddCustomPhrase({
      vi: newVi.trim(),
      zh: newZh.trim(),
      pinyin: newPinyin.trim(),
      category: newCategory,
    });
    setNewVi('');
    setNewZh('');
    setNewPinyin('');
    setAddFormOpen(false);
  };

  const handleSendToConversation = (item: MergedPhraseItem) => {
    setSelectedPhraseId(item.id);
    setActiveTab('conversation');
  };

  const handleToolClick = (
    e: React.MouseEvent,
    provider: TranslateProviderTemplate,
    url: string | null
  ) => {
    setOfflineMsg(null);
    if (!isOnline) {
      e.preventDefault();
      setOfflineMsg('Cần mạng để mở trang này');
      return;
    }
    if (!url) {
      e.preventDefault();
      setOfflineMsg(`URL mẫu cho "${provider.name}" chưa hợp lệ — hãy kiểm tra trong Cài đặt.`);
      return;
    }
    if (provider.mode === 'manual' && translateText.trim()) {
      void navigator.clipboard?.writeText(translateText.trim()).catch(() => {});
    }
  };

  const showCategorySafetyBanner =
    categoryFilter === 'dining' || categoryFilter === 'emergency';

  const containerPadding = mode === 'sheet' ? 'space-y-3.5' : 'space-y-4';

  return (
    <div className={containerPadding}>
      {/* Header + Tabs */}
      <LingnanCard className={mode === 'sheet' ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-3.5'}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#C8102E]">
              Module 13 · Offline-first (không dùng API dịch)
            </p>
            <h2 className="font-serif-display text-lg sm:text-xl font-bold text-[#1C1917]">
              Giao tiếp tiếng Trung (Phổ thông)
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {mode === 'sheet' && onNavigate && (
              <button
                type="button"
                onClick={() => {
                  onCloseSheet?.();
                  onNavigate('communicate');
                }}
                className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917]"
              >
                Mở toàn trang
              </button>
            )}
            {onCloseSheet && (
              <button
                type="button"
                onClick={onCloseSheet}
                aria-label="Đóng giao tiếp"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#F3EFE6] text-[#1C1917] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* 3 Tabs */}
        <div className="grid grid-cols-3 gap-1.5 bg-[#FAF8F5] p-1 rounded-xl border border-[#E7E2D8]">
          <button
            type="button"
            onClick={() => setActiveTab('phrases')}
            className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'phrases'
                ? 'bg-[#C8102E] text-white shadow-sm'
                : 'text-[#6B6560] hover:text-[#1C1917]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Sổ cụm từ</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('conversation')}
            className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'conversation'
                ? 'bg-[#C8102E] text-white shadow-sm'
                : 'text-[#6B6560] hover:text-[#1C1917]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Hội thoại</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tools')}
            className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'tools'
                ? 'bg-[#C8102E] text-white shadow-sm'
                : 'text-[#6B6560] hover:text-[#1C1917]'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Công cụ dịch</span>
          </button>
        </div>
      </LingnanCard>

      {/* TAB 1: SỔ CỤM TỪ (OFFLINE) */}
      {activeTab === 'phrases' && (
        <div className="space-y-3">
          <LingnanCard className="p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Tìm tiếng Việt (có/không dấu), Hán tự, Pinyin..."
                  aria-label="Tìm kiếm cụm từ"
                  className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] pl-9 pr-9 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E] focus:bg-white"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    aria-label="Xóa từ khóa"
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#6B6560]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setAddFormOpen((v) => !v)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-semibold text-[#C8102E] flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm cụm từ riêng</span>
              </button>
            </div>

            {/* Category filter strip */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition ${
                  categoryFilter === 'all'
                    ? 'bg-[#C8102E] border-[#C8102E] text-white'
                    : 'bg-[#FAF8F5] border-[#E7E2D8] text-[#6B6560]'
                }`}
              >
                Tất cả ({allMergedPhrases.length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('starred')}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border flex items-center gap-1 transition ${
                  categoryFilter === 'starred'
                    ? 'bg-[#B45309] border-[#B45309] text-white'
                    : 'bg-[#FAF8F5] border-[#E7E2D8] text-[#6B6560]'
                }`}
              >
                <Star className="w-3.5 h-3.5" />
                <span>Đã gắn sao ({favoriteIds.length})</span>
              </button>
              {COMM_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryFilter(c.id)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition ${
                    categoryFilter === c.id
                      ? 'bg-[#C8102E] border-[#C8102E] text-white'
                      : 'bg-[#FAF8F5] border-[#E7E2D8] text-[#6B6560]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Add custom phrase collapsible form */}
            {addFormOpen && (
              <form
                onSubmit={handleCreatePhrase}
                className="rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#1C1917]">
                    Thêm cụm từ riêng (lưu vào Firestore)
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddFormOpen(false)}
                    className="text-xs text-[#6B6560]"
                  >
                    Đóng
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={newVi}
                    onChange={(e) => setNewVi(e.target.value)}
                    placeholder="Nghĩa tiếng Việt *"
                    className="min-h-[40px] rounded-lg bg-white border border-[#E7E2D8] px-3 text-xs text-[#1C1917]"
                  />
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={newZh}
                    onChange={(e) => setNewZh(e.target.value)}
                    placeholder="Hán tự giản thể (简体中文) *"
                    className="min-h-[40px] rounded-lg bg-white border border-[#E7E2D8] px-3 text-xs font-hanzi text-[#1C1917]"
                  />
                  <input
                    type="text"
                    maxLength={240}
                    value={newPinyin}
                    onChange={(e) => setNewPinyin(e.target.value)}
                    placeholder="Pinyin có dấu thanh (tùy chọn)"
                    className="min-h-[40px] rounded-lg bg-white border border-[#E7E2D8] px-3 text-xs text-[#1C1917]"
                  />
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as CommCategoryKey)}
                    className="min-h-[40px] rounded-lg bg-white border border-[#E7E2D8] px-3 text-xs text-[#1C1917]"
                  >
                    {COMM_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A90D26] text-white text-xs font-semibold"
                >
                  Lưu vào Sổ cụm từ
                </button>
              </form>
            )}
          </LingnanCard>

          {/* Required safety warning for Ăn uống và dị ứng & Khẩn cấp và y tế */}
          {showCategorySafetyBanner && (
            <div
              role="note"
              className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs text-[#92400E] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
              <span>{SAFETY_WARNING_TEXT}</span>
            </div>
          )}

          {/* Phrase results */}
          {filteredPhrases.length === 0 ? (
            <LingnanCard className="p-6 text-center text-xs text-[#6B6560]">
              Không tìm thấy cụm từ phù hợp. Bạn có thể bấm &ldquo;Thêm cụm từ riêng&rdquo; hoặc chuyển sang tab Công cụ dịch.
            </LingnanCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredPhrases.map((item) => {
                const isStarred = favoriteSet.has(item.id);
                const needsWarning = item.category === 'dining' || item.category === 'emergency';

                return (
                  <LingnanCard key={item.id} className="p-3.5 flex flex-col justify-between gap-2.5">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[11px] font-medium text-[#C8102E] truncate">
                            {COMM_CATEGORY_MAP[item.category]}
                          </span>
                          {item.source === 'custom' && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#15805B]/10 text-[#15805B]">
                              Tự thêm
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleStar(item.id)}
                            aria-label={isStarred ? 'Bỏ gắn sao' : 'Gắn sao'}
                            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center hover:bg-[#FAF8F5]"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                isStarred
                                  ? 'fill-[#D4A437] text-[#B45309]'
                                  : 'text-[#6B6560]'
                              }`}
                            />
                          </button>
                          {item.customRecord && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomPhrase(item.customRecord!)}
                              aria-label="Xóa cụm từ riêng"
                              className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-[#6B6560] hover:text-[#C8102E]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-sm font-semibold text-[#1C1917]">{item.vi}</p>
                      <p className="font-hanzi text-2xl font-bold text-[#1C1917] pt-0.5 leading-snug">
                        {item.zh}
                      </p>
                      {item.pinyin && (
                        <p className="text-xs text-[#6B6560] italic">{item.pinyin}</p>
                      )}
                      {needsWarning && !showCategorySafetyBanner && (
                        <p className="text-[11px] text-[#B45309] pt-0.5">
                          {SAFETY_WARNING_TEXT}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCardDisplay({
                            zh: item.zh,
                            pinyin: item.pinyin,
                            vi: item.vi,
                          })
                        }
                        className="min-h-[40px] flex-1 px-2.5 rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                      >
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Đưa cho người bản xứ xem</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendToConversation(item)}
                        className="min-h-[40px] px-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center justify-center gap-1 transition"
                        title="Dùng trong tab Hội thoại"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#15805B]" />
                        <span>Hội thoại</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText(item.zh, item.id)}
                        aria-label="Sao chép chữ Hán"
                        className="min-h-[40px] px-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center justify-center gap-1 transition"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-[#15805B]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[#6B6560]" />
                        )}
                      </button>
                    </div>
                  </LingnanCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HỘI THOẠI (OFFLINE, SESSION-ONLY) */}
      {activeTab === 'conversation' && (
        <div className="space-y-3">
          {/* Top card: Selected phrase in huge Hanzi */}
          <LingnanCard className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#C8102E]">
                Câu bạn muốn nói ({COMM_CATEGORY_MAP[selectedPhrase.category]})
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('phrases')}
                className="min-h-[34px] px-3 rounded-lg bg-[#FAF8F5] border border-[#E7E2D8] text-xs font-medium text-[#1C1917]"
              >
                Chọn câu khác từ Sổ
              </button>
            </div>

            <div className="rounded-2xl bg-white border border-[#E7E2D8] p-4 sm:p-5 text-center space-y-2">
              <p className="font-hanzi text-3xl sm:text-5xl font-bold text-[#1C1917] leading-snug">
                {selectedPhrase.zh}
              </p>
              {selectedPhrase.pinyin && (
                <p className="text-sm text-[#C8102E] font-medium">{selectedPhrase.pinyin}</p>
              )}
              <p className="text-xs text-[#6B6560]">{selectedPhrase.vi}</p>
            </div>

            <button
              type="button"
              onClick={() =>
                setCardDisplay({
                  zh: selectedPhrase.zh,
                  pinyin: selectedPhrase.pinyin,
                  vi: selectedPhrase.vi,
                })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Đưa cho người bản xứ xem</span>
            </button>
          </LingnanCard>

          {/* Bottom card: Local person reply (session memory only, NOT saved to Firestore) */}
          <LingnanCard className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label
                  htmlFor="local-reply-input"
                  className="text-sm font-semibold text-[#1C1917] block"
                >
                  Người bản xứ gõ trả lời
                </label>
                <p className="text-[11px] text-[#6B6560]">
                  Mời họ gõ tiếng Trung trực tiếp trên bàn phím điện thoại (chỉ lưu tạm trong phiên, không ghi Firestore)
                </p>
              </div>
            </div>

            <textarea
              id="local-reply-input"
              rows={3}
              value={localReply}
              onChange={(e) => setLocalReply(e.target.value)}
              placeholder="请在这里输入中文回复..."
              className="w-full rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3 font-hanzi text-lg text-[#1C1917] focus:outline-none focus:border-[#C8102E] focus:bg-white"
            />

            {localReply.trim() && (
              <div className="rounded-xl bg-white border border-[#E7E2D8] p-4 space-y-1">
                <p className="text-[11px] font-medium text-[#6B6560]">Hiển thị cỡ lớn:</p>
                <p className="font-hanzi text-2xl sm:text-3xl font-bold text-[#1C1917] leading-relaxed break-words select-all">
                  {localReply}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!localReply.trim()}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(localReply);
                    setReplyCopied(true);
                    setTimeout(() => setReplyCopied(false), 1500);
                  } catch {
                    // ignore
                  }
                }}
                className="min-h-[42px] flex-1 px-3 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] disabled:opacity-50 border border-[#E7E2D8] text-xs font-semibold text-[#1C1917] flex items-center justify-center gap-1.5"
              >
                {replyCopied ? (
                  <Check className="w-4 h-4 text-[#15805B]" />
                ) : (
                  <Copy className="w-4 h-4 text-[#6B6560]" />
                )}
                <span>{replyCopied ? 'Đã sao chép' : 'Sao chép'}</span>
              </button>

              <button
                type="button"
                disabled={!localReply}
                onClick={() => setLocalReply('')}
                className="min-h-[42px] px-4 rounded-xl bg-[#FAF8F5] hover:bg-[#FEF2F2] disabled:opacity-50 border border-[#E7E2D8] text-xs font-semibold text-[#C8102E]"
              >
                Xóa
              </button>

              {localReply.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setTranslateText(localReply.slice(0, 500));
                    setDirection('zh-vi');
                    setActiveTab('tools');
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#15805B] hover:bg-[#11694B] text-white text-xs font-semibold"
                >
                  Đưa sang Tab 3 dịch
                </button>
              )}
            </div>

            <p className="text-xs text-[#6B6560] bg-[#FAF8F5] border border-[#E7E2D8] rounded-xl px-3 py-2">
              Dán nội dung vào công cụ dịch ở tab 3 để đọc nghĩa tiếng Việt.
            </p>
          </LingnanCard>
        </div>
      )}

      {/* TAB 3: CÔNG CỤ DỊCH CÓ SẴN (CẦN MẠNG) */}
      {activeTab === 'tools' && (
        <div className="space-y-3">
          <LingnanCard className="p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 bg-[#FAF8F5] p-1 rounded-xl border border-[#E7E2D8]">
                <button
                  type="button"
                  onClick={() => setDirection('vi-zh')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition ${
                    direction === 'vi-zh'
                      ? 'bg-[#C8102E] text-white'
                      : 'text-[#6B6560] hover:text-[#1C1917]'
                  }`}
                >
                  Việt → Trung
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('zh-vi')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition ${
                    direction === 'zh-vi'
                      ? 'bg-[#C8102E] text-white'
                      : 'text-[#6B6560] hover:text-[#1C1917]'
                  }`}
                >
                  Trung → Việt
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setDirection((d) => (d === 'vi-zh' ? 'zh-vi' : 'vi-zh'))
                }
                aria-label="Đảo chiều dịch"
                className="min-h-[38px] px-2.5 rounded-lg bg-[#FAF8F5] border border-[#E7E2D8] text-xs font-medium text-[#1C1917] flex items-center gap-1"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Đảo chiều</span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="tr-text-input" className="text-xs text-[#6B6560]">
                  Nhập câu cần dịch (tối đa 500 ký tự)
                </label>
                <span className="text-[11px] tabular-nums text-[#6B6560]">
                  {translateText.length}/500
                </span>
              </div>
              <textarea
                id="tr-text-input"
                rows={3}
                maxLength={500}
                value={translateText}
                onChange={(e) => setTranslateText(e.target.value.slice(0, 500))}
                placeholder={
                  direction === 'vi-zh'
                    ? 'Nhập tiếng Việt để điền sẵn vào công cụ dịch...'
                    : 'Dán chữ Trung cần đọc nghĩa tiếng Việt...'
                }
                className="w-full rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] p-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E] focus:bg-white"
              />
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  disabled={!translateText.trim()}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(translateText);
                      setTranslateCopied(true);
                      setTimeout(() => setTranslateCopied(false), 1500);
                    } catch {
                      // ignore
                    }
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] disabled:opacity-50 border border-[#E7E2D8] text-xs font-semibold text-[#1C1917] flex items-center gap-1.5"
                >
                  {translateCopied ? (
                    <Check className="w-3.5 h-3.5 text-[#15805B]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#6B6560]" />
                  )}
                  <span>{translateCopied ? 'Đã sao chép' : 'Sao chép'}</span>
                </button>
                {translateText && (
                  <button
                    type="button"
                    onClick={() => setTranslateText('')}
                    className="min-h-[40px] px-3 rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] text-xs text-[#6B6560]"
                  >
                    Xóa
                  </button>
                )}
              </div>
            </div>

            {offlineMsg && (
              <div
                role="alert"
                className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs text-[#991B1B] font-medium"
              >
                {offlineMsg}
              </div>
            )}

            <div className="space-y-2 pt-1 border-t border-[#E7E2D8]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#1C1917]">
                  Mở công cụ dịch bên ngoài (tab mới)
                </p>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      onCloseSheet?.();
                      onNavigate('settings');
                    }}
                    className="text-xs font-medium text-[#C8102E] flex items-center gap-1"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Sửa link trong Cài đặt</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {translateProviders.map((prov) => {
                  const targetUrl = buildTranslateProviderUrl(
                    prov,
                    translateText,
                    direction
                  );
                  const isManual = prov.mode === 'manual';

                  return (
                    <a
                      key={prov.id}
                      href={isOnline && targetUrl ? targetUrl : '#'}
                      target={isOnline && targetUrl ? '_blank' : undefined}
                      rel="noopener noreferrer"
                      onClick={(e) => handleToolClick(e, prov, targetUrl)}
                      className={`min-h-[48px] px-3.5 py-2 rounded-xl border transition flex items-center justify-between gap-2 ${
                        !isOnline
                          ? 'bg-[#FAF8F5] border-[#E7E2D8] text-[#6B6560]'
                          : 'bg-[#FAF8F5] hover:bg-[#F3EFE6] border-[#E7E2D8] text-[#1C1917]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{prov.name}</p>
                        <p className="text-[11px] text-[#6B6560] truncate">
                          mẫu – hãy thử link{isManual ? ' · mở trang chủ & dán' : ''}
                        </p>
                      </div>
                      <ExternalLink className="w-4 h-4 text-[#C8102E] shrink-0" />
                    </a>
                  );
                })}
              </div>
            </div>
          </LingnanCard>

          {/* Static collapsible "Chuẩn bị trước chuyến đi" block */}
          {!prepDismissed && (
            <LingnanCard className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif-display text-sm font-bold text-[#1C1917]">
                  Chuẩn bị trước chuyến đi
                </h3>
                <button
                  type="button"
                  onClick={() => setPrepDismissed(true)}
                  className="text-xs text-[#6B6560] hover:text-[#1C1917]"
                >
                  Ẩn
                </button>
              </div>
              <ul className="space-y-1.5 text-xs text-[#6B6560] list-disc pl-4 leading-relaxed">
                <li>
                  Tải gói ngôn ngữ tiếng Trung offline trong ứng dụng dịch có sẵn trên điện thoại khi còn ở Việt Nam.
                </li>
                <li>
                  Cài thêm một ứng dụng dịch của Trung Quốc (ví dụ Baidu hoặc Youdao) làm dự phòng, và kiểm tra nó chạy được ở Việt Nam.
                </li>
                <li>
                  Thử chế độ máy bay ở nhà để chắc chắn Sổ cụm từ vẫn mở.
                </li>
              </ul>
            </LingnanCard>
          )}
        </div>
      )}

      {/* Fullscreen "Đưa cho người bản xứ xem" Overlay (Pure white background, black text, tap anywhere to exit) */}
      {cardDisplay && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hiển thị chữ Hán cỡ lớn cho người bản xứ"
          onClick={() => setCardDisplay(null)}
          className="fixed inset-0 z-[70] bg-white text-black flex flex-col items-center justify-center p-6 sm:p-10 text-center cursor-pointer select-none"
        >
          <div className="max-w-3xl w-full space-y-6">
            <p className="font-hanzi text-4xl sm:text-6xl font-bold text-black leading-snug break-words select-text">
              {cardDisplay.zh}
            </p>
            {cardDisplay.pinyin && (
              <p className="text-base sm:text-xl text-black/80 font-medium">
                {cardDisplay.pinyin}
              </p>
            )}
            {cardDisplay.vi && (
              <p className="text-sm text-black/60 pt-2">{cardDisplay.vi}</p>
            )}
          </div>
          <p className="mt-12 text-xs text-black/45">
            Chạm vào màn hình bất kỳ để thoát
          </p>
        </div>
      )}
    </div>
  );
};
