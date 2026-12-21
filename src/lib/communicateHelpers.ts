import phrasesBankRaw from '../data/phrasesBank.json';
import { PHRASES_DATA } from './seedData';
import type {
  CommCategoryKey,
  MergedPhraseItem,
  TranslateProviderTemplate,
  UserPhrase,
} from '../types/trip';

export const COMM_CATEGORIES: Array<{ id: CommCategoryKey; label: string }> = [
  { id: 'greetings', label: 'Chào hỏi' },
  { id: 'dining', label: 'Ăn uống và dị ứng' },
  { id: 'shopping', label: 'Mua sắm và trả giá' },
  { id: 'taxi', label: 'Di chuyển, BTS & Grab' },
  { id: 'hotel', label: 'Khách sạn Eleven' },
  { id: 'payment', label: 'Thanh toán & PromptPay' },
  { id: 'emergency', label: 'Khẩn cấp và y tế' },
  { id: 'directions', label: 'Hỏi đường & đền chùa' },
];

export const COMM_CATEGORY_MAP: Record<CommCategoryKey, string> = {
  greetings: 'Chào hỏi',
  dining: 'Ăn uống và dị ứng',
  shopping: 'Mua sắm và trả giá',
  taxi: 'Di chuyển, BTS & Grab',
  hotel: 'Khách sạn Eleven',
  payment: 'Thanh toán & PromptPay',
  emergency: 'Khẩn cấp và y tế',
  directions: 'Hỏi đường & đền chùa',
};

export const SAFETY_WARNING_TEXT =
  'Bản dịch có thể sai; với dị ứng hoặc cấp cứu hãy kèm hình ảnh hoặc gọi Cảnh sát Du lịch Thái (1155) / Cấp cứu (1669).';

export const DEFAULT_TRANSLATE_PROVIDERS: TranslateProviderTemplate[] = [
  {
    id: 'tr_google',
    name: 'Google Translate',
    urlTemplate: 'https://translate.google.com/?sl={sl}&tl={tl}&text={text}&op=translate',
    mode: 'prefill',
    thCode: 'th',
  },
  {
    id: 'tr_bing',
    name: 'Microsoft Bing Translator',
    urlTemplate: 'https://www.bing.com/translator?from={sl}&to={tl}&text={text}',
    mode: 'prefill',
    thCode: 'th',
  },
];

const STARS_STORAGE_KEY = 'bangkok2027_v2_phrase_stars';
const TRANSLATE_PROVIDERS_STORAGE_KEY = 'bangkok2027_v2_translate_providers';
const MYMEMORY_EMAIL_STORAGE_KEY = 'bangkok2027_v2_mymemory_email';

interface StaticPhraseRecord {
  id: string;
  category: CommCategoryKey;
  vi: string;
  th: string;
  pronunciation: string;
}

const STATIC_BANK = phrasesBankRaw as StaticPhraseRecord[];

export function normalizeSearchText(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

function normalizeThKey(th: string): string {
  return (th || '')
    .replace(/[\s.,!?/()]/g, '')
    .trim();
}

export function mergePhraseSources(customPhrases: UserPhrase[]): MergedPhraseItem[] {
  const seenTh = new Set<string>();
  const seenVi = new Set<string>();
  const merged: MergedPhraseItem[] = [];

  const pushUnique = (item: MergedPhraseItem) => {
    const thKey = normalizeThKey(item.th);
    const viKey = normalizeSearchText(item.vi).replace(/[?.!,]/g, '');
    if ((thKey && seenTh.has(thKey)) || (viKey && seenVi.has(viKey))) {
      return;
    }
    if (thKey) seenTh.add(thKey);
    if (viKey) seenVi.add(viKey);
    merged.push(item);
  };

  // 1. Custom user phrases from Firestore (newest first)
  for (const cp of customPhrases) {
    pushUnique({
      id: `custom_${cp.id}`,
      vi: cp.vi,
      th: cp.th,
      pronunciation: cp.pronunciation,
      category: cp.category,
      source: 'custom',
      machine: Boolean(cp.machine),
      customRecord: cp,
    });
  }

  // 2. Bundled static Thai JSON phrasebook (always available 100% offline)
  for (const sp of STATIC_BANK) {
    pushUnique({
      id: sp.id,
      vi: sp.vi,
      th: sp.th,
      pronunciation: sp.pronunciation,
      category: sp.category,
      source: 'bank',
    });
  }

  // 3. PHRASES_DATA from module "Cụm từ hữu ích" (merge non-duplicates)
  for (const lp of PHRASES_DATA) {
    pushUnique({
      id: `base_${lp.id}`,
      vi: lp.vi,
      th: lp.th,
      pronunciation: lp.pronunciation,
      category: lp.category as CommCategoryKey,
      source: 'legacy',
    });
  }

  return merged;
}

export function loadFavoritePhraseIds(): string[] {
  try {
    const raw = localStorage.getItem(STARS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function saveFavoritePhraseIds(ids: string[]): void {
  try {
    localStorage.setItem(STARS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

export function loadMyMemoryEmail(): string {
  try {
    return (localStorage.getItem(MYMEMORY_EMAIL_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveMyMemoryEmail(email: string): string {
  const clean = (email || '').trim().slice(0, 120);
  try {
    if (clean) {
      localStorage.setItem(MYMEMORY_EMAIL_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(MYMEMORY_EMAIL_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
  return clean;
}

export function sanitizeTranslateProviders(
  input: TranslateProviderTemplate[] | undefined
): TranslateProviderTemplate[] {
  if (!Array.isArray(input) || input.length === 0) {
    return DEFAULT_TRANSLATE_PROVIDERS;
  }
  return input.slice(0, 15).map((p, idx) => ({
    id: (p.id || `tr_${idx + 1}`).slice(0, 40),
    name: (p.name || 'Công cụ dịch').trim().slice(0, 80) || 'Công cụ dịch',
    urlTemplate: (p.urlTemplate || '').trim().slice(0, 400),
    mode: p.mode === 'manual' ? 'manual' : 'prefill',
    thCode: 'th',
  }));
}

export function loadTranslateProviders(): TranslateProviderTemplate[] {
  try {
    const raw = localStorage.getItem(TRANSLATE_PROVIDERS_STORAGE_KEY);
    if (!raw) return DEFAULT_TRANSLATE_PROVIDERS;
    const parsed = JSON.parse(raw);
    return sanitizeTranslateProviders(parsed);
  } catch {
    return DEFAULT_TRANSLATE_PROVIDERS;
  }
}

export function saveTranslateProviders(list: TranslateProviderTemplate[]): TranslateProviderTemplate[] {
  const sanitized = sanitizeTranslateProviders(list);
  try {
    localStorage.setItem(TRANSLATE_PROVIDERS_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // ignore
  }
  return sanitized;
}

export function buildTranslateProviderUrl(
  provider: TranslateProviderTemplate,
  text: string,
  direction: 'vi-th' | 'th-vi'
): string | null {
  if (!provider.urlTemplate || typeof provider.urlTemplate !== 'string') return null;
  const targetCode = provider.thCode || 'th';
  const sl = direction === 'vi-th' ? 'vi' : targetCode;
  const tl = direction === 'vi-th' ? targetCode : 'vi';
  const encodedText = encodeURIComponent(text || '');

  const finalUrl = provider.urlTemplate
    .trim()
    .split('{sl}')
    .join(sl)
    .split('{tl}')
    .join(tl)
    .split('{text}')
    .join(encodedText);

  if (!/^https?:\/\/[^\s]+$/i.test(finalUrl)) return null;
  try {
    const parsed = new URL(finalUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
