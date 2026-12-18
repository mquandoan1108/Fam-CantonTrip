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
  { id: 'taxi', label: 'Di chuyển và taxi' },
  { id: 'hotel', label: 'Khách sạn' },
  { id: 'payment', label: 'Thanh toán Alipay/WeChat' },
  { id: 'emergency', label: 'Khẩn cấp và y tế' },
  { id: 'directions', label: 'Hỏi đường' },
];

export const COMM_CATEGORY_MAP: Record<CommCategoryKey, string> = {
  greetings: 'Chào hỏi',
  dining: 'Ăn uống và dị ứng',
  shopping: 'Mua sắm và trả giá',
  taxi: 'Di chuyển và taxi',
  hotel: 'Khách sạn',
  payment: 'Thanh toán Alipay/WeChat',
  emergency: 'Khẩn cấp và y tế',
  directions: 'Hỏi đường',
};

export const SAFETY_WARNING_TEXT =
  'Bản dịch có thể sai; với dị ứng hoặc cấp cứu hãy kèm hình ảnh hoặc nhờ người hỗ trợ.';

export const DEFAULT_TRANSLATE_PROVIDERS: TranslateProviderTemplate[] = [
  {
    id: 'tr_google',
    name: 'Google Translate',
    urlTemplate: 'https://translate.google.com/?sl={sl}&tl={tl}&text={text}&op=translate',
    mode: 'prefill',
    zhCode: 'zh-CN',
  },
  {
    id: 'tr_bing',
    name: 'Microsoft Bing Translator',
    urlTemplate: 'https://www.bing.com/translator?from={sl}&to={tl}&text={text}',
    mode: 'prefill',
    zhCode: 'zh-Hans',
  },
  {
    id: 'tr_baidu',
    name: 'Baidu Fanyi (百度翻译)',
    urlTemplate: 'https://fanyi.baidu.com/',
    mode: 'manual',
    zhCode: 'zh-CN',
  },
  {
    id: 'tr_youdao',
    name: 'Youdao (有道翻译)',
    urlTemplate: 'https://fanyi.youdao.com/',
    mode: 'manual',
    zhCode: 'zh-CN',
  },
];

const STARS_STORAGE_KEY = 'canton2027_phrase_stars';
const TRANSLATE_PROVIDERS_STORAGE_KEY = 'canton2027_translate_providers';
const MYMEMORY_EMAIL_STORAGE_KEY = 'canton2027_mymemory_email';

interface StaticPhraseRecord {
  id: string;
  category: CommCategoryKey;
  vi: string;
  zh: string;
  pinyin: string;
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

function normalizeZhKey(zh: string): string {
  return (zh || '')
    .replace(/[\s。！？，、.,!?/()（）]/g, '')
    .trim();
}

export function mergePhraseSources(customPhrases: UserPhrase[]): MergedPhraseItem[] {
  const seenZh = new Set<string>();
  const seenVi = new Set<string>();
  const merged: MergedPhraseItem[] = [];

  const pushUnique = (item: MergedPhraseItem) => {
    const zhKey = normalizeZhKey(item.zh);
    const viKey = normalizeSearchText(item.vi).replace(/[?.!,]/g, '');
    if ((zhKey && seenZh.has(zhKey)) || (viKey && seenVi.has(viKey))) {
      return;
    }
    if (zhKey) seenZh.add(zhKey);
    if (viKey) seenVi.add(viKey);
    merged.push(item);
  };

  // 1. Custom user phrases from Firestore (newest first)
  for (const cp of customPhrases) {
    pushUnique({
      id: `custom_${cp.id}`,
      vi: cp.vi,
      zh: cp.zh,
      pinyin: cp.pinyin,
      category: cp.category,
      source: 'custom',
      machine: Boolean(cp.machine),
      customRecord: cp,
    });
  }

  // 2. Bundled 120+ static JSON phrasebook (always available 100% offline)
  for (const sp of STATIC_BANK) {
    pushUnique({
      id: sp.id,
      vi: sp.vi,
      zh: sp.zh,
      pinyin: sp.pinyin,
      category: sp.category,
      source: 'bank',
    });
  }

  // 3. Existing PHRASES_DATA from module "Cụm từ hữu ích" (merge non-duplicates)
  for (const lp of PHRASES_DATA) {
    pushUnique({
      id: `legacy_${lp.id}`,
      vi: lp.vi,
      zh: lp.zh,
      pinyin: lp.pinyin,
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
    zhCode: p.zhCode === 'zh-Hans' ? 'zh-Hans' : 'zh-CN',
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
  direction: 'vi-zh' | 'zh-vi'
): string | null {
  if (!provider.urlTemplate || typeof provider.urlTemplate !== 'string') return null;
  const trimmedText = (text || '').trim().slice(0, 500);
  const zhCode =
    provider.zhCode ||
    (provider.urlTemplate.toLowerCase().includes('bing.com') ? 'zh-Hans' : 'zh-CN');
  const sl = direction === 'vi-zh' ? 'vi' : zhCode;
  const tl = direction === 'vi-zh' ? zhCode : 'vi';

  let result = provider.urlTemplate.trim();
  result = result.split('{sl}').join(encodeURIComponent(sl));
  result = result.split('{tl}').join(encodeURIComponent(tl));
  result = result.split('{text}').join(encodeURIComponent(trimmedText));

  if (!/^https?:\/\/[^\s]+$/i.test(result)) {
    return null;
  }
  try {
    const parsed = new URL(result);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
