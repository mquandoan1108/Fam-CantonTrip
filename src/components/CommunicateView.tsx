import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookmarkPlus,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Languages,
  Loader2,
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
import {
  getMyMemoryQuotaStatus,
  MAX_TRANSLATE_INPUT_CHARS,
  translateInApp,
  type AzureTranslationConfig,
  type MyMemoryQuotaStatus,
  type TranslateDirection,
  type TranslateResult,
} from '../lib/translateClient';
import type {
  CommCategoryKey,
  MergedPhraseItem,
  ModuleId,
  TranslateProviderTemplate,
  UserPhrase,
} from '../types/trip';
import { ThaiKanokCard } from './BangkokMotifs';

export type CommunicateTab = 'phrases' | 'conversation' | 'tools';

const MACHINE_REMINDER_TEXT =
  'Dịch máy, có thể sai. Với dị ứng hoặc cấp cứu hãy dùng Sổ cụm từ hoặc nhờ người hỗ trợ.';

interface CommunicateViewProps {
  mode?: 'page' | 'sheet';
  isOnline: boolean;
  customPhrases: UserPhrase[];
  phrasesRulesBlocked?: boolean;
  azureConfig?: AzureTranslationConfig;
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
  phrasesRulesBlocked = false,
  azureConfig,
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
    th: string;
    pronunciation?: string;
    vi?: string;
  } | null>(null);

  // Custom phrase form
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [newVi, setNewVi] = useState('');
  const [newTh, setNewTh] = useState('');
  const [newPronunciation, setNewPronunciation] = useState('');
  const [newCategory, setNewCategory] = useState<CommCategoryKey>('greetings');

  // Merged offline phrasebook
  const allMergedPhrases = useMemo(
    () => mergePhraseSources(customPhrases),
    [customPhrases]
  );

  // Tab 2: Conversation (session-only memory, NEVER saved to Firestore)
  const [selectedPhraseId, setSelectedPhraseId] = useState<string>('pb_g01');
  const [localReply, setLocalReply] = useState('');
  const [replyCopied, setReplyCopied] = useState(false);
  const [replyTranslating, setReplyTranslating] = useState(false);
  const [replyTranslation, setReplyTranslation] = useState<TranslateResult | null>(null);
  const [replySaveCat, setReplySaveCat] = useState<CommCategoryKey>('greetings');
  const [replySaved, setReplySaved] = useState(false);

  // Tab 3: In-app browser translation + collapsible external fallback
  const [translateText, setTranslateText] = useState('');
  const [direction, setDirection] = useState<TranslateDirection>('vi-th');
  const [reverseCheck, setReverseCheck] = useState(true);
  const [translating, setTranslating] = useState(false);
  const [translationResult, setTranslationResult] = useState<TranslateResult | null>(null);
  const [resultCopied, setResultCopied] = useState(false);
  const [saveCategory, setSaveCategory] = useState<CommCategoryKey>('greetings');
  const [savedToPhrases, setSavedToPhrases] = useState(false);
  const [externalFallbackOpen, setExternalFallbackOpen] = useState(false);
  const [externalLinkError, setExternalLinkError] = useState<string | null>(null);
  const [prepDismissed, setPrepDismissed] = useState(false);
  const [quotaStatus, setQuotaStatus] = useState<MyMemoryQuotaStatus>(() =>
    getMyMemoryQuotaStatus()
  );

  const translateProviders: TranslateProviderTemplate[] = useMemo(
    () => loadTranslateProviders(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [translateProvidersVersion, activeTab]
  );

  const selectedPhrase: MergedPhraseItem = useMemo(() => {
    return (
      allMergedPhrases.find((p) => p.id === selectedPhraseId) ??
      allMergedPhrases[0] ?? {
        id: 'fallback_hello',
        vi: 'Xin chào',
        th: '你好',
        pronunciation: 'nǐ hǎo',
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
      const pyNorm = normalizeSearchText(item.pronunciation);
      const zhRaw = (item.th || '').toLowerCase();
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
    if (!newVi.trim() || !newTh.trim()) return;
    onAddCustomPhrase({
      vi: newVi.trim(),
      th: newTh.trim(),
      pronunciation: newPronunciation.trim(),
      category: newCategory,
      machine: false,
    });
    setNewVi('');
    setNewTh('');
    setNewPronunciation('');
    setAddFormOpen(false);
  };

  const handleSendToConversation = (item: MergedPhraseItem) => {
    setSelectedPhraseId(item.id);
    setActiveTab('conversation');
  };

  const handleTranslateTab2Reply = async () => {
    const trimmed = localReply.trim().slice(0, MAX_TRANSLATE_INPUT_CHARS);
    if (!trimmed || replyTranslating) return;
    setReplyTranslating(true);
    setReplySaved(false);
    try {
      const res = await translateInApp({
        text: trimmed,
        direction: 'th-vi',
        phrases: allMergedPhrases,
        isOnline,
        azureConfig,
        reverseCheck: false,
      });
      setReplyTranslation(res);
    } finally {
      setQuotaStatus(getMyMemoryQuotaStatus());
      setReplyTranslating(false);
    }
  };

  const handleSaveTab2ReplyToPhrasebook = () => {
    if (!replyTranslation || !replyTranslation.ok) return;
    const trimmedZh = localReply.trim().slice(0, 200);
    const trimmedVi = replyTranslation.translatedText.trim().slice(0, 160);
    if (!trimmedZh || !trimmedVi) return;
    onAddCustomPhrase({
      vi: trimmedVi,
      th: trimmedZh,
      pronunciation: replyTranslation.pronunciation || '',
      category: replySaveCat,
      machine: replyTranslation.isMachine,
    });
    setReplySaved(true);
  };

  const handleTranslateTab3 = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (translating) return;
    setTranslating(true);
    setSavedToPhrases(false);
    setExternalLinkError(null);
    try {
      const res = await translateInApp({
        text: translateText,
        direction,
        phrases: allMergedPhrases,
        isOnline,
        azureConfig,
        reverseCheck: direction === 'vi-th' ? reverseCheck : false,
      });
      setTranslationResult(res);
      if (!res.ok && (res.code === 'NETWORK_BLOCKED' || res.code === 'TIMEOUT')) {
        setExternalFallbackOpen(true);
      }
    } finally {
      setQuotaStatus(getMyMemoryQuotaStatus());
      setTranslating(false);
    }
  };

  const handleSaveTab3ToPhrasebook = () => {
    if (!translationResult || !translationResult.ok) return;
    const vi =
      direction === 'vi-th'
        ? translateText.trim().slice(0, 160)
        : translationResult.translatedText.trim().slice(0, 160);
    const th =
      direction === 'vi-th'
        ? translationResult.translatedText.trim().slice(0, 200)
        : translateText.trim().slice(0, 200);
    if (!vi || !th) return;

    onAddCustomPhrase({
      vi,
      th,
      pronunciation: translationResult.pronunciation || '',
      category: saveCategory,
      machine: translationResult.isMachine,
    });
    setSavedToPhrases(true);
  };

  const handleToolClick = (
    e: React.MouseEvent,
    provider: TranslateProviderTemplate,
    url: string | null
  ) => {
    setExternalLinkError(null);
    if (!isOnline) {
      e.preventDefault();
      setExternalLinkError('Cần mạng để mở trang này');
      return;
    }
    if (!url) {
      e.preventDefault();
      setExternalLinkError(`URL mẫu cho "${provider.name}" chưa hợp lệ — hãy kiểm tra trong Cài đặt.`);
      return;
    }
    if (provider.mode === 'manual' && translateText.trim()) {
      void navigator.clipboard?.writeText(translateText.trim()).catch(() => {});
    }
  };

  const showCategorySafetyBanner =
    categoryFilter === 'dining' || categoryFilter === 'emergency';

  const containerPadding = mode === 'sheet' ? 'space-y-3.5' : 'space-y-4';

  const renderSourceBadge = (
    badge: 'Từ sổ cụm từ' | 'Đã dịch trước đó' | 'Dịch máy, có thể sai',
    isMachine: boolean,
    providerNote?: string
  ) => {
    const toneClass =
      badge === 'Từ sổ cụm từ'
        ? 'bg-[#2BA68A]/12 text-[#2BA68A] border-[#2BA68A]/25'
        : badge === 'Đã dịch trước đó'
          ? 'bg-[#D97706]/15 text-[#FBBF24] border-[#D97706]/45'
          : 'bg-[#D4A437]/15 text-[#D4A437] border-[#D4A437]/45';
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${toneClass}`}>
          {badge}
        </span>
        {isMachine && providerNote && (
          <span className="text-[11px] text-[#94A3B8]">{providerNote}</span>
        )}
      </div>
    );
  };

  return (
    <div className={containerPadding}>
      {/* Header + Tabs */}
      <ThaiKanokCard className={mode === 'sheet' ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-3.5'}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#D4A437]">
              Module 13 · Sổ cụm từ offline · Dịch trực tiếp trình duyệt
            </p>
            <h2 className="font-serif-display text-lg sm:text-xl font-bold text-[#F8FAFC]">
              Giao tiếp tiếng Thái (Bangkok)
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
                className="min-h-[38px] px-2.5 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC]"
              >
                Mở toàn trang
              </button>
            )}
            {onCloseSheet && (
              <button
                type="button"
                onClick={onCloseSheet}
                aria-label="Đóng giao tiếp"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1C2B45] text-[#F8FAFC] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* 3 Tabs */}
        <div className="grid grid-cols-3 gap-1.5 bg-[#162238] p-1 rounded-xl border border-[#24324A]">
          <button
            type="button"
            onClick={() => setActiveTab('phrases')}
            className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'phrases'
                ? 'bg-[#D4A437] text-[#0B1220] shadow-sm'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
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
                ? 'bg-[#D4A437] text-[#0B1220] shadow-sm'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Hội thoại</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('tools');
              setQuotaStatus(getMyMemoryQuotaStatus());
            }}
            className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              activeTab === 'tools'
                ? 'bg-[#D4A437] text-[#0B1220] shadow-sm'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Languages className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Dịch trong app</span>
          </button>
        </div>
      </ThaiKanokCard>

      {/* TAB 1: SỔ CỤM TỪ (OFFLINE) */}
      {activeTab === 'phrases' && (
        <div className="space-y-3">
          <ThaiKanokCard className="p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Tìm tiếng Việt (có/không dấu), chữ Thái, phiên âm..."
                  aria-label="Tìm kiếm cụm từ"
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] pl-9 pr-9 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220]"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    aria-label="Xóa từ khóa"
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#94A3B8]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setAddFormOpen((v) => !v)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-semibold text-[#D4A437] flex items-center gap-1.5 shrink-0"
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
                    ? 'bg-[#D4A437] border-[#D4A437] text-[#0B1220]'
                    : 'bg-[#162238] border-[#24324A] text-[#94A3B8]'
                }`}
              >
                Tất cả ({allMergedPhrases.length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('starred')}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border flex items-center gap-1 transition ${
                  categoryFilter === 'starred'
                    ? 'bg-[#D97706] border-[#D97706] text-[#0B1220]'
                    : 'bg-[#162238] border-[#24324A] text-[#94A3B8]'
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
                      ? 'bg-[#D4A437] border-[#D4A437] text-[#0B1220]'
                      : 'bg-[#162238] border-[#24324A] text-[#94A3B8]'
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
                className="rounded-xl bg-[#162238] border border-[#24324A] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#F8FAFC]">
                    Thêm cụm từ riêng (lưu vào Firestore)
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddFormOpen(false)}
                    className="text-xs text-[#94A3B8]"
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
                    className="min-h-[40px] rounded-lg bg-[#162238] border border-[#24324A] px-3 text-xs text-[#F8FAFC]"
                  />
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={newTh}
                    onChange={(e) => setNewTh(e.target.value)}
                    placeholder="Chữ Thái (ภาษาไทย) *"
                    className="min-h-[40px] rounded-lg bg-[#162238] border border-[#24324A] px-3 text-xs font-thai text-[#F8FAFC]"
                  />
                  <input
                    type="text"
                    maxLength={240}
                    value={newPronunciation}
                    onChange={(e) => setNewPronunciation(e.target.value)}
                    placeholder="Phiên âm có dấu thanh (tùy chọn)"
                    className="min-h-[40px] rounded-lg bg-[#162238] border border-[#24324A] px-3 text-xs text-[#F8FAFC]"
                  />
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as CommCategoryKey)}
                    className="min-h-[40px] rounded-lg bg-[#162238] border border-[#24324A] px-3 text-xs text-[#F8FAFC]"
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
                  className="min-h-[40px] px-4 rounded-lg bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-xs font-semibold"
                >
                  Lưu vào Sổ cụm từ
                </button>
              </form>
            )}
          </ThaiKanokCard>

          {/* Notice if Firestore rules for phrases collection have not been deployed yet */}
          {phrasesRulesBlocked && (
            <div
              role="note"
              className="rounded-xl bg-[#D97706]/15 border border-[#D97706]/45 px-3.5 py-2.5 text-xs text-[#FDE68A] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FBBF24]" />
              <span>
                132 cụm từ offline vẫn hoạt động bình thường. Để lưu/đồng bộ thêm &ldquo;cụm từ riêng&rdquo; qua Firestore, hãy deploy file{' '}
                <code className="font-mono font-semibold">firestore.rules</code> mới nhất lên Firebase Console.
              </span>
            </div>
          )}

          {/* Required safety warning for Ăn uống và dị ứng & Khẩn cấp và y tế */}
          {showCategorySafetyBanner && (
            <div
              role="note"
              className="rounded-xl bg-[#D97706]/15 border border-[#D97706]/45 px-3.5 py-2.5 text-xs text-[#FDE68A] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FBBF24]" />
              <span>{SAFETY_WARNING_TEXT}</span>
            </div>
          )}

          {/* Phrase results */}
          {filteredPhrases.length === 0 ? (
            <ThaiKanokCard className="p-6 text-center text-xs text-[#94A3B8]">
              Không tìm thấy cụm từ phù hợp. Bạn có thể bấm &ldquo;Thêm cụm từ riêng&rdquo; hoặc chuyển sang tab Dịch trong app.
            </ThaiKanokCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredPhrases.map((item) => {
                const isStarred = favoriteSet.has(item.id);
                const needsWarning = item.category === 'dining' || item.category === 'emergency';

                return (
                  <ThaiKanokCard key={item.id} className="p-3.5 flex flex-col justify-between gap-2.5">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="text-[11px] font-medium text-[#D4A437] truncate">
                            {COMM_CATEGORY_MAP[item.category]}
                          </span>
                          {item.source === 'custom' && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#2BA68A]/10 text-[#2BA68A]">
                              Tự thêm
                            </span>
                          )}
                          {item.machine && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#D97706]/15 text-[#FBBF24] border border-[#D97706]/45">
                              chưa kiểm
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleStar(item.id)}
                            aria-label={isStarred ? 'Bỏ gắn sao' : 'Gắn sao'}
                            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center hover:bg-[#1C2B45]"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                isStarred
                                  ? 'fill-[#D4A437] text-[#FBBF24]'
                                  : 'text-[#94A3B8]'
                              }`}
                            />
                          </button>
                          {item.customRecord && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomPhrase(item.customRecord!)}
                              aria-label="Xóa cụm từ riêng"
                              className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#F87171]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-sm font-semibold text-[#F8FAFC]">{item.vi}</p>
                      <p className="font-thai text-2xl font-bold text-[#F8FAFC] pt-0.5 leading-snug">
                        {item.th}
                      </p>
                      {item.pronunciation && (
                        <p className="text-xs text-[#94A3B8] italic">{item.pronunciation}</p>
                      )}
                      {needsWarning && !showCategorySafetyBanner && (
                        <p className="text-[11px] text-[#FBBF24] pt-0.5">
                          {SAFETY_WARNING_TEXT}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCardDisplay({
                            th: item.th,
                            pronunciation: item.pronunciation,
                            vi: item.vi,
                          })
                        }
                        className="min-h-[40px] flex-1 px-2.5 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                      >
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Đưa cho người bản xứ xem</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendToConversation(item)}
                        className="min-h-[40px] px-2.5 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center justify-center gap-1 transition"
                        title="Dùng trong tab Hội thoại"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#2BA68A]" />
                        <span>Hội thoại</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText(item.th, item.id)}
                        aria-label="Sao chép chữ Thái"
                        className="min-h-[40px] px-2.5 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center justify-center gap-1 transition"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-[#2BA68A]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[#94A3B8]" />
                        )}
                      </button>
                    </div>
                  </ThaiKanokCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HỘI THOẠI (OFFLINE, SESSION-ONLY + DỊCH SANG TIẾNG VIỆT) */}
      {activeTab === 'conversation' && (
        <div className="space-y-3">
          {/* Top card: Selected phrase in huge Hanzi */}
          <ThaiKanokCard className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#D4A437]">
                Câu bạn muốn nói ({COMM_CATEGORY_MAP[selectedPhrase.category]})
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('phrases')}
                className="min-h-[34px] px-3 rounded-lg bg-[#162238] border border-[#24324A] text-xs font-medium text-[#F8FAFC]"
              >
                Chọn câu khác từ Sổ
              </button>
            </div>

            <div className="rounded-2xl bg-[#162238] border border-[#24324A] p-4 sm:p-5 text-center space-y-2">
              <p className="font-thai text-3xl sm:text-5xl font-bold text-[#F8FAFC] leading-snug">
                {selectedPhrase.th}
              </p>
              {selectedPhrase.pronunciation && (
                <p className="text-sm text-[#D4A437] font-medium">{selectedPhrase.pronunciation}</p>
              )}
              <p className="text-xs text-[#94A3B8]">{selectedPhrase.vi}</p>
            </div>

            <button
              type="button"
              onClick={() =>
                setCardDisplay({
                  th: selectedPhrase.th,
                  pronunciation: selectedPhrase.pronunciation,
                  vi: selectedPhrase.vi,
                })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Đưa cho người bản xứ xem</span>
            </button>
          </ThaiKanokCard>

          {/* Bottom card: Local person reply (session memory only, NOT saved to Firestore) */}
          <ThaiKanokCard className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label
                  htmlFor="local-reply-input"
                  className="text-sm font-semibold text-[#F8FAFC] block"
                >
                  Người bản xứ gõ trả lời
                </label>
                <p className="text-[11px] text-[#94A3B8]">
                  Mời họ gõ tiếng Thái trực tiếp trên bàn phím điện thoại (chỉ lưu tạm trong phiên, không ghi Firestore)
                </p>
              </div>
            </div>

            <textarea
              id="local-reply-input"
              rows={3}
              maxLength={MAX_TRANSLATE_INPUT_CHARS}
              value={localReply}
              onChange={(e) => {
                setLocalReply(e.target.value.slice(0, MAX_TRANSLATE_INPUT_CHARS));
                setReplyTranslation(null);
                setReplySaved(false);
              }}
              placeholder="请在这里输入中文回复..."
              className="w-full rounded-xl bg-[#162238] border border-[#24324A] p-3 font-thai text-lg text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220]"
            />

            {localReply.trim() && (
              <div className="rounded-xl bg-[#162238] border border-[#24324A] p-4 space-y-1">
                <p className="text-[11px] font-medium text-[#94A3B8]">Hiển thị cỡ lớn:</p>
                <p className="font-thai text-2xl sm:text-3xl font-bold text-[#F8FAFC] leading-relaxed break-words select-all">
                  {localReply}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!localReply.trim() || replyTranslating}
                onClick={() => void handleTranslateTab2Reply()}
                className="min-h-[42px] flex-1 px-3.5 rounded-xl bg-[#2BA68A] hover:bg-[#239077] disabled:opacity-50 text-[#0B1220] text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                {replyTranslating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Languages className="w-4 h-4" />
                )}
                <span>{replyTranslating ? 'Đang dịch...' : 'Dịch sang tiếng Việt'}</span>
              </button>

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
                className="min-h-[42px] px-3 rounded-xl bg-[#162238] hover:bg-[#1C2B45] disabled:opacity-50 border border-[#24324A] text-xs font-semibold text-[#F8FAFC] flex items-center justify-center gap-1.5"
              >
                {replyCopied ? (
                  <Check className="w-4 h-4 text-[#2BA68A]" />
                ) : (
                  <Copy className="w-4 h-4 text-[#94A3B8]" />
                )}
                <span>{replyCopied ? 'Đã sao chép' : 'Sao chép'}</span>
              </button>

              <button
                type="button"
                disabled={!localReply}
                onClick={() => {
                  setLocalReply('');
                  setReplyTranslation(null);
                  setReplySaved(false);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#162238] hover:bg-[#D4A437]/15 disabled:opacity-50 border border-[#24324A] text-xs font-semibold text-[#D4A437]"
              >
                Xóa
              </button>
            </div>

            {replyTranslation && replyTranslation.ok && (
              <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3.5 space-y-2.5">
                {renderSourceBadge(
                  replyTranslation.badge,
                  replyTranslation.isMachine,
                  replyTranslation.providerNote
                )}
                <p className="text-base font-bold text-[#F8FAFC]">
                  {replyTranslation.translatedText}
                </p>
                {replyTranslation.pronunciation && (
                  <p className="text-xs text-[#94A3B8] italic">{replyTranslation.pronunciation}</p>
                )}

                {replyTranslation.source !== 'phrasebook' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <select
                      value={replySaveCat}
                      onChange={(e) => setReplySaveCat(e.target.value as CommCategoryKey)}
                      aria-label="Chọn nhóm lưu cụm từ"
                      className="min-h-[36px] rounded-lg bg-[#162238] border border-[#24324A] px-2.5 text-xs text-[#F8FAFC]"
                    >
                      {COMM_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={replySaved}
                      onClick={handleSaveTab2ReplyToPhrasebook}
                      className="min-h-[36px] px-3 rounded-lg bg-[#162238] hover:bg-[#1C2B45] disabled:opacity-60 border border-[#24324A] text-xs font-semibold text-[#D4A437] flex items-center gap-1.5"
                    >
                      {replySaved ? (
                        <Check className="w-3.5 h-3.5 text-[#2BA68A]" />
                      ) : (
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      )}
                      <span>{replySaved ? 'Đã lưu vào Sổ cụm từ' : 'Lưu vào sổ cụm từ'}</span>
                    </button>
                  </div>
                )}

                {replyTranslation.isMachine && (
                  <p className="text-[11px] text-[#FDE68A] flex items-start gap-1.5 pt-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FBBF24]" />
                    <span>{MACHINE_REMINDER_TEXT}</span>
                  </p>
                )}
              </div>
            )}

            {replyTranslation && !replyTranslation.ok && (
              <div
                role="alert"
                className="rounded-xl bg-[#D4A437]/15 border border-[#D4A437]/45 px-3.5 py-2.5 text-xs text-[#FCA5A5] flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-medium">{replyTranslation.message}</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('phrases')}
                  className="px-2.5 py-1 rounded-lg bg-[#162238] border border-[#D4A437]/45 text-[11px] font-semibold text-[#FCA5A5]"
                >
                  Mở Sổ cụm từ
                </button>
              </div>
            )}
          </ThaiKanokCard>
        </div>
      )}

      {/* TAB 3: DỊCH TRONG APP (PHRASEBOOK -> LOCAL CACHE -> BROWSER API) */}
      {activeTab === 'tools' && (
        <div className="space-y-3">
          <ThaiKanokCard className="p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 bg-[#162238] p-1 rounded-xl border border-[#24324A]">
                <button
                  type="button"
                  onClick={() => {
                    setDirection('vi-th');
                    setTranslationResult(null);
                  }}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition ${
                    direction === 'vi-th'
                      ? 'bg-[#D4A437] text-[#0B1220]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Việt → Thái
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirection('th-vi');
                    setTranslationResult(null);
                  }}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition ${
                    direction === 'th-vi'
                      ? 'bg-[#D4A437] text-[#0B1220]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  Thái → Việt
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDirection((d) => (d === 'vi-th' ? 'th-vi' : 'vi-th'));
                  setTranslationResult(null);
                }}
                aria-label="Đảo chiều dịch"
                className="min-h-[38px] px-2.5 rounded-lg bg-[#162238] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center gap-1"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Đảo chiều</span>
              </button>
            </div>

            <form onSubmit={handleTranslateTab3} className="space-y-2.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="tr-text-input" className="text-xs text-[#94A3B8]">
                    Nhập câu cần dịch (tối đa {MAX_TRANSLATE_INPUT_CHARS} ký tự)
                  </label>
                  <span className="text-[11px] tabular-nums text-[#94A3B8]">
                    {translateText.length}/{MAX_TRANSLATE_INPUT_CHARS}
                  </span>
                </div>
                <textarea
                  id="tr-text-input"
                  rows={3}
                  maxLength={MAX_TRANSLATE_INPUT_CHARS}
                  value={translateText}
                  onChange={(e) => {
                    setTranslateText(e.target.value.slice(0, MAX_TRANSLATE_INPUT_CHARS));
                    setSavedToPhrases(false);
                  }}
                  placeholder={
                    direction === 'vi-th'
                      ? 'Ví dụ: Tôi không ăn cay, làm ơn cho ít muối...'
                      : 'Dán chữ Trung cần dịch nghĩa tiếng Việt...'
                  }
                  className="w-full rounded-xl bg-[#162238] border border-[#24324A] p-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437] focus:bg-[#0B1220]"
                />
              </div>

              {direction === 'vi-th' && (
                <div className="rounded-xl bg-[#162238] border border-[#24324A] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#F8FAFC] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reverseCheck}
                      onChange={(e) => setReverseCheck(e.target.checked)}
                      className="w-4 h-4 accent-[#D4A437] rounded"
                    />
                    <span>Dịch ngược để kiểm tra</span>
                  </label>
                  <span className="text-[11px] text-[#94A3B8]">
                    Dịch ngược tốn gấp đôi ký tự trong hạn mức.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={!translateText.trim() || translating}
                  className="min-h-[44px] flex-1 px-4 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] disabled:opacity-50 text-[#0B1220] text-xs font-semibold flex items-center justify-center gap-2 transition"
                >
                  {translating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Languages className="w-4 h-4" />
                  )}
                  <span>{translating ? 'Đang dịch...' : 'Dịch'}</span>
                </button>

                {translateText && (
                  <button
                    type="button"
                    onClick={() => {
                      setTranslateText('');
                      setTranslationResult(null);
                      setSavedToPhrases(false);
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#162238] border border-[#24324A] text-xs font-medium text-[#94A3B8]"
                  >
                    Xóa
                  </button>
                )}
              </div>
            </form>

            {/* Daily free quota counter */}
            <div className="rounded-xl bg-[#162238] border border-[#24324A] px-3 py-2 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                <span className="font-semibold text-[#F8FAFC] tabular-nums">
                  Đã dùng {quotaStatus.usedChars.toLocaleString('vi-VN')} /{' '}
                  {quotaStatus.dailyLimit.toLocaleString('vi-VN')} ký tự hôm nay
                </span>
                {azureConfig?.enabled && azureConfig.key && azureConfig.region && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#2BA68A]/10 text-[#2BA68A]">
                    Azure F0 đang bật
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Hạn mức tính theo mạng đang dùng, 2 người dùng chung mạng có thể dùng chung lượt.
              </p>
              {quotaStatus.warnOver80 && (
                <p className="text-[11px] font-medium text-[#FBBF24]">
                  Đã dùng trên 80% hạn mức miễn phí hôm nay — ưu tiên dùng Sổ cụm từ offline.
                </p>
              )}
            </div>

            {/* Error display */}
            {translationResult && !translationResult.ok && (
              <div
                role="alert"
                className="rounded-xl bg-[#D4A437]/15 border border-[#D4A437]/45 px-3.5 py-3 text-xs text-[#FCA5A5] flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-medium">{translationResult.message}</span>
                {(translationResult.code === 'OFFLINE' ||
                  translationResult.code === 'QUOTA_EXCEEDED' ||
                  translationResult.code === 'NETWORK_BLOCKED' ||
                  translationResult.code === 'TIMEOUT') && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('phrases')}
                    className="min-h-[34px] px-3 rounded-lg bg-[#162238] border border-[#D4A437]/45 text-xs font-semibold text-[#FCA5A5]"
                  >
                    Mở Sổ cụm từ
                  </button>
                )}
              </div>
            )}

            {/* Translation Result Card */}
            {translationResult && translationResult.ok && (
              <div className="rounded-2xl bg-[#162238] border border-[#24324A] p-4 space-y-3">
                {renderSourceBadge(
                  translationResult.badge,
                  translationResult.isMachine,
                  translationResult.providerNote
                )}

                <div className="space-y-1.5">
                  <p
                    className={
                      direction === 'vi-th'
                        ? 'font-thai text-3xl sm:text-4xl font-bold text-[#F8FAFC] leading-snug break-words select-all'
                        : 'text-xl sm:text-2xl font-bold text-[#F8FAFC] leading-snug break-words select-all'
                    }
                  >
                    {translationResult.translatedText}
                  </p>
                  {translationResult.pronunciation && (
                    <p className="text-sm text-[#D4A437] font-medium">
                      {translationResult.pronunciation}
                    </p>
                  )}
                  {translationResult.backTranslation && (
                    <p className="text-xs text-[#2BA68A] bg-[#2BA68A]/8 border border-[#2BA68A]/20 rounded-lg px-2.5 py-1.5">
                      <span className="font-semibold">Dịch ngược kiểm tra:</span>{' '}
                      {translationResult.backTranslation}
                    </p>
                  )}
                  {translationResult.backTranslationWarning && (
                    <p className="text-[11px] text-[#FBBF24]">
                      {translationResult.backTranslationWarning}
                    </p>
                  )}
                </div>

                {/* Result action buttons */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const zhForCard =
                        direction === 'vi-th'
                          ? translationResult.translatedText
                          : translateText.trim();
                      const viForCard =
                        direction === 'vi-th'
                          ? translateText.trim()
                          : translationResult.translatedText;
                      setCardDisplay({
                        th: zhForCard,
                        pronunciation: translationResult.pronunciation,
                        vi: viForCard,
                      });
                    }}
                    className="min-h-[42px] flex-1 px-3 rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Đưa cho người bản xứ xem</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(translationResult.translatedText);
                        setResultCopied(true);
                        setTimeout(() => setResultCopied(false), 1500);
                      } catch {
                        // ignore
                      }
                    }}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5"
                  >
                    {resultCopied ? (
                      <Check className="w-3.5 h-3.5 text-[#2BA68A]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#94A3B8]" />
                    )}
                    <span>{resultCopied ? 'Đã sao chép' : 'Sao chép'}</span>
                  </button>
                </div>

                {translationResult.source !== 'phrasebook' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#24324A]">
                    <select
                      value={saveCategory}
                      onChange={(e) => setSaveCategory(e.target.value as CommCategoryKey)}
                      aria-label="Chọn nhóm lưu vào Sổ cụm từ"
                      className="min-h-[38px] rounded-lg bg-[#162238] border border-[#24324A] px-2.5 text-xs text-[#F8FAFC]"
                    >
                      {COMM_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={savedToPhrases}
                      onClick={handleSaveTab3ToPhrasebook}
                      className="min-h-[38px] px-3.5 rounded-lg bg-[#162238] hover:bg-[#1C2B45] disabled:opacity-60 border border-[#24324A] text-xs font-semibold text-[#D4A437] flex items-center gap-1.5"
                    >
                      {savedToPhrases ? (
                        <Check className="w-3.5 h-3.5 text-[#2BA68A]" />
                      ) : (
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      )}
                      <span>{savedToPhrases ? 'Đã lưu (chưa kiểm)' : 'Lưu vào sổ cụm từ'}</span>
                    </button>
                  </div>
                )}

                {translationResult.isMachine && (
                  <div
                    role="note"
                    className="rounded-xl bg-[#D97706]/15 border border-[#D97706]/45 px-3 py-2 text-[11px] text-[#FDE68A] flex items-start gap-2"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FBBF24]" />
                    <span>{MACHINE_REMINDER_TEXT}</span>
                  </div>
                )}
              </div>
            )}
          </ThaiKanokCard>

          {/* Collapsible External Tools Fallback (collapsed by default; auto-opens on network failure) */}
          <ThaiKanokCard className="p-4 space-y-3">
            <button
              type="button"
              onClick={() => setExternalFallbackOpen((v) => !v)}
              aria-expanded={externalFallbackOpen}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <div>
                <p className="text-xs font-semibold text-[#F8FAFC]">
                  Mở công cụ ngoài (dự phòng)
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  Dùng khi mạng chặn API dịch trong app (Google Translate, Bing Translator)
                </p>
              </div>
              {externalFallbackOpen ? (
                <ChevronUp className="w-4 h-4 text-[#94A3B8] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#94A3B8] shrink-0" />
              )}
            </button>

            {externalFallbackOpen && (
              <div className="space-y-3 pt-2 border-t border-[#24324A]">
                {externalLinkError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#D4A437]/15 border border-[#D4A437]/45 px-3 py-2 text-xs text-[#FCA5A5]"
                  >
                    {externalLinkError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#94A3B8]">Mở tab mới với câu đã nhập:</p>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        onCloseSheet?.();
                        onNavigate('settings');
                      }}
                      className="text-xs font-medium text-[#D4A437] flex items-center gap-1"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Sửa link &amp; dịch nâng cao trong Cài đặt</span>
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
                            ? 'bg-[#162238] border-[#24324A] text-[#94A3B8]'
                            : 'bg-[#162238] hover:bg-[#1C2B45] border-[#24324A] text-[#F8FAFC]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{prov.name}</p>
                          <p className="text-[11px] text-[#94A3B8] truncate">
                            mẫu – hãy thử link{isManual ? ' · mở trang chủ & dán' : ''}
                          </p>
                        </div>
                        <ExternalLink className="w-4 h-4 text-[#D4A437] shrink-0" />
                      </a>
                    );
                  })}
                </div>

                {!prepDismissed && (
                  <div className="rounded-xl bg-[#162238] border border-[#24324A] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#F8FAFC]">
                        Chuẩn bị trước chuyến đi
                      </p>
                      <button
                        type="button"
                        onClick={() => setPrepDismissed(true)}
                        className="text-[11px] text-[#94A3B8] hover:text-[#F8FAFC]"
                      >
                        Ẩn
                      </button>
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#94A3B8] list-disc pl-4 leading-relaxed">
                      <li>
                        Tải gói ngôn ngữ tiếng Thái offline trong ứng dụng dịch có sẵn trên điện thoại khi còn ở Việt Nam.
                      </li>
                      <li>
                        Chuẩn bị sẵn ứng dụng Google Translate offline gói tiếng Thái để phòng lúc mất sóng.
                      </li>
                      <li>
                        Thử chế độ máy bay ở nhà để chắc chắn Sổ cụm từ vẫn mở.
                      </li>
                    </ul>
                  </div>
                )}
              </div>
            )}
          </ThaiKanokCard>
        </div>
      )}

      {/* Fullscreen "Đưa cho người bản xứ xem" Overlay (Pure white background, black text, tap anywhere to exit) */}
      {cardDisplay && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hiển thị chữ Thái cỡ lớn cho người bản xứ"
          onClick={() => setCardDisplay(null)}
          className="fixed inset-0 z-[70] bg-white text-black flex flex-col items-center justify-center p-6 sm:p-10 text-center cursor-pointer select-none"
        >
          <div className="max-w-3xl w-full space-y-6">
            <p className="font-thai text-4xl sm:text-6xl font-bold text-black leading-snug break-words select-text">
              {cardDisplay.th}
            </p>
            {cardDisplay.pronunciation && (
              <p className="text-base sm:text-xl text-black/80 font-medium">
                {cardDisplay.pronunciation}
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
