import { loadMyMemoryEmail, normalizeSearchText } from './communicateHelpers';
import type { MergedPhraseItem } from '../types/trip';

export type TranslateDirection = 'vi-th' | 'th-vi';

export type TranslateSourceType = 'phrasebook' | 'cache' | 'mymemory' | 'azure';

export interface AzureTranslationConfig {
  enabled: boolean;
  key?: string;
  region?: string;
}

export interface TranslateSuccessResult {
  ok: true;
  source: TranslateSourceType;
  badge: 'Từ sổ cụm từ' | 'Đã dịch trước đó' | 'Dịch máy, có thể sai';
  isMachine: boolean;
  providerNote?: string;
  translatedText: string;
  pronunciation?: string;
  backTranslation?: string;
  backTranslationWarning?: string;
  matchedItem?: MergedPhraseItem;
}

export type TranslateErrorCode =
  | 'EMPTY'
  | 'OFFLINE'
  | 'QUOTA_EXCEEDED'
  | 'NETWORK_BLOCKED'
  | 'TIMEOUT';

export interface TranslateErrorResult {
  ok: false;
  code: TranslateErrorCode;
  message: string;
}

export type TranslateResult = TranslateSuccessResult | TranslateErrorResult;

export interface MyMemoryQuotaStatus {
  date: string;
  usedChars: number;
  dailyLimit: number;
  hasEmail: boolean;
  warnOver80: boolean;
}

export const TRANSLATE_TIMEOUT_MS = 8000;
export const MAX_TRANSLATE_INPUT_CHARS = 300;
export const MYMEMORY_CHUNK_MAX_BYTES = 450;

const TRANSLATE_CACHE_KEY = 'bangkok2027_v2_translate_cache';
const MYMEMORY_QUOTA_KEY = 'bangkok2027_v2_mymemory_quota';
const MAX_CACHE_ENTRIES = 200;

interface CachedTranslationEntry {
  key: string;
  direction: TranslateDirection;
  translatedText: string;
  pronunciation?: string;
  backTranslation?: string;
  isMachine: boolean;
  providerNote?: string;
  cachedAt: number;
}

interface QuotaRecord {
  date: string;
  chars: number;
}

const memoryFallbackStorage = new Map<string, string>();

function readStorageItem(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {
    // ignore
  }
  return memoryFallbackStorage.get(key) ?? null;
}

function writeStorageItem(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return;
    }
  } catch {
    // ignore
  }
  memoryFallbackStorage.set(key, value);
}

export function getTodayDateISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

const VIET_FILLER_TOKENS = new Set([
  'a',
  'nhe',
  'nha',
  'voi',
  'giup',
  'dum',
  'gium',
  'xin',
  'lam',
  'on',
  'cho',
]);

function stripPunctuationForMatch(text: string): string {
  return text
    .replace(/[?.!,;:'"()（）【】[\]「」『』、。！？，；：…·~—\-_/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePhraseMatchKey(text: string, direction: TranslateDirection): string {
  const base = direction === 'vi-th' ? normalizeSearchText(text) : (text || '').trim();
  return stripPunctuationForMatch(base);
}

function tokenizeWords(normalized: string): string[] {
  return normalized
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/**
 * Step 2a: Exact or close match against the offline phrasebook (case & diacritic insensitive).
 */
export function findPhrasebookMatch(
  input: string,
  direction: TranslateDirection,
  phrases: MergedPhraseItem[]
): MergedPhraseItem | null {
  const queryKey = normalizePhraseMatchKey(input, direction);
  if (!queryKey) return null;

  // 1. Exact normalized match
  for (const item of phrases) {
    const candidate = direction === 'vi-th' ? item.vi : item.th;
    const candidateKey = normalizePhraseMatchKey(candidate, direction);
    if (candidateKey && candidateKey === queryKey) {
      return item;
    }
  }

  // 2. Close match (only for meaningful phrases >= 4 chars / 2+ tokens in vi-th, >= 2 chars in th-vi)
  if (direction === 'th-vi') {
    const compactQuery = queryKey.replace(/\s+/g, '');
    if (compactQuery.length < 2) return null;
    for (const item of phrases) {
      const compactCand = normalizePhraseMatchKey(item.th, 'th-vi').replace(/\s+/g, '');
      if (!compactCand) continue;
      if (
        (compactCand.includes(compactQuery) || compactQuery.includes(compactCand)) &&
        Math.min(compactCand.length, compactQuery.length) /
          Math.max(compactCand.length, compactQuery.length) >=
          0.78
      ) {
        return item;
      }
    }
    return null;
  }

  const queryTokens = tokenizeWords(queryKey);
  if (queryKey.length < 5 || queryTokens.length < 2) return null;

  const queryCoreTokens = queryTokens.filter((t) => !VIET_FILLER_TOKENS.has(t));
  let bestMatch: MergedPhraseItem | null = null;
  let bestScore = 0;

  for (const item of phrases) {
    const candKey = normalizePhraseMatchKey(item.vi, 'vi-th');
    if (!candKey) continue;
    const candTokens = tokenizeWords(candKey);
    const candCoreTokens = candTokens.filter((t) => !VIET_FILLER_TOKENS.has(t));

    // Exact after removing politeness fillers
    if (
      queryCoreTokens.length >= 2 &&
      queryCoreTokens.join(' ') === candCoreTokens.join(' ')
    ) {
      return item;
    }

    // Token containment / Jaccard similarity check
    const querySet = new Set(queryCoreTokens.length > 0 ? queryCoreTokens : queryTokens);
    const candSet = new Set(candCoreTokens.length > 0 ? candCoreTokens : candTokens);
    let intersection = 0;
    for (const t of querySet) {
      if (candSet.has(t)) intersection += 1;
    }
    const union = new Set([...querySet, ...candSet]).size;
    const jaccard = union > 0 ? intersection / union : 0;
    const minLenRatio =
      Math.min(candKey.length, queryKey.length) / Math.max(candKey.length, queryKey.length);

    if (jaccard >= 0.8 && minLenRatio >= 0.72 && jaccard > bestScore) {
      bestScore = jaccard;
      bestMatch = item;
    }
  }

  return bestMatch;
}

function makeCacheKey(text: string, direction: TranslateDirection): string {
  const norm =
    direction === 'vi-th'
      ? normalizeSearchText(text).replace(/\s+/g, ' ')
      : (text || '').trim().replace(/\s+/g, ' ');
  return `${direction}|${norm}`;
}

function loadTranslationCache(): CachedTranslationEntry[] {
  try {
    const raw = readStorageItem(TRANSLATE_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CachedTranslationEntry[]) : [];
  } catch {
    return [];
  }
}

function saveTranslationCache(entries: CachedTranslationEntry[]): void {
  try {
    writeStorageItem(TRANSLATE_CACHE_KEY, JSON.stringify(entries.slice(0, MAX_CACHE_ENTRIES)));
  } catch {
    // ignore storage limits
  }
}

export function lookupCachedTranslation(
  text: string,
  direction: TranslateDirection
): CachedTranslationEntry | null {
  const key = makeCacheKey(text, direction);
  if (!key.endsWith('|')) {
    const entries = loadTranslationCache();
    return entries.find((e) => e.key === key) ?? null;
  }
  return null;
}

export function storeCachedTranslation(
  text: string,
  direction: TranslateDirection,
  entry: Omit<CachedTranslationEntry, 'key' | 'direction' | 'cachedAt'>
): void {
  const key = makeCacheKey(text, direction);
  if (key.endsWith('|')) return;
  const existing = loadTranslationCache().filter((e) => e.key !== key);
  existing.unshift({
    key,
    direction,
    ...entry,
    cachedAt: Date.now(),
  });
  saveTranslationCache(existing);
}

export function getMyMemoryQuotaStatus(emailOverride?: string): MyMemoryQuotaStatus {
  const today = getTodayDateISO();
  const email = (emailOverride ?? loadMyMemoryEmail()).trim();
  const hasEmail = Boolean(email);
  const dailyLimit = hasEmail ? 50_000 : 5_000;

  let usedChars = 0;
  try {
    const raw = readStorageItem(MYMEMORY_QUOTA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<QuotaRecord>;
      if (parsed.date === today && typeof parsed.chars === 'number' && parsed.chars >= 0) {
        usedChars = parsed.chars;
      }
    }
  } catch {
    usedChars = 0;
  }

  return {
    date: today,
    usedChars,
    dailyLimit,
    hasEmail,
    warnOver80: usedChars >= Math.floor(dailyLimit * 0.8),
  };
}

export function recordMyMemoryChars(charsCount: number, emailOverride?: string): MyMemoryQuotaStatus {
  const current = getMyMemoryQuotaStatus(emailOverride);
  const nextChars = current.usedChars + Math.max(0, Math.round(charsCount));
  writeStorageItem(
    MYMEMORY_QUOTA_KEY,
    JSON.stringify({
      date: current.date,
      chars: nextChars,
    })
  );
  return {
    ...current,
    usedChars: nextChars,
    warnOver80: nextChars >= Math.floor(current.dailyLimit * 0.8),
  };
}

/**
 * Splits text into chunks whose UTF-8 byte length is strictly <= maxBytes (default 450 bytes),
 * preferring sentence boundaries, then clause boundaries, then whitespace, then codepoints.
 */
export function splitTextIntoUtf8Chunks(
  text: string,
  maxBytes: number = MYMEMORY_CHUNK_MAX_BYTES
): string[] {
  const cleaned = (text || '').trim();
  if (!cleaned) return [];
  if (utf8ByteLength(cleaned) <= maxBytes) return [cleaned];

  const splitByRegexKeepDelimiter = (str: string, regex: RegExp): string[] => {
    const matches = str.match(regex);
    return matches ? matches.filter((p) => p.length > 0) : [str];
  };

  // Recursive packing by delimiter hierarchy
  const splitOversizedPiece = (piece: string, level: number): string[] => {
    if (utf8ByteLength(piece) <= maxBytes) return [piece];

    let subParts: string[];
    if (level === 0) {
      subParts = splitByRegexKeepDelimiter(piece, /[^.!?。！？\n]+[.!?。！？\n]*/g);
    } else if (level === 1) {
      subParts = splitByRegexKeepDelimiter(piece, /[^,;，；、]+[,;，；、]*/g);
    } else if (level === 2) {
      subParts = splitByRegexKeepDelimiter(piece, /\S+\s*/g);
    } else {
      // Split cleanly by Unicode codepoints so multi-byte characters are never broken
      const chars = Array.from(piece);
      const out: string[] = [];
      let acc = '';
      for (const ch of chars) {
        if (utf8ByteLength(acc + ch) > maxBytes) {
          if (acc) out.push(acc);
          acc = ch;
        } else {
          acc += ch;
        }
      }
      if (acc) out.push(acc);
      return out;
    }

    if (subParts.length <= 1) {
      return splitOversizedPiece(piece, level + 1);
    }

    const packed: string[] = [];
    let current = '';

    for (const part of subParts) {
      if (utf8ByteLength(part) > maxBytes) {
        if (current) {
          packed.push(current.trim());
          current = '';
        }
        packed.push(...splitOversizedPiece(part, level + 1));
        continue;
      }

      const candidate = current + part;
      if (utf8ByteLength(candidate) <= maxBytes) {
        current = candidate;
      } else {
        if (current) packed.push(current.trim());
        current = part;
      }
    }
    if (current.trim()) packed.push(current.trim());
    return packed;
  };

  return splitOversizedPiece(cleaned, 0).filter((c) => c.length > 0);
}

class ProviderCallError extends Error {
  code: TranslateErrorCode;
  constructor(code: TranslateErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
  timeoutMs: number = TRANSLATE_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ProviderCallError(
        'TIMEOUT',
        'Không gọi được dịch vụ dịch từ mạng này (hết thời gian chờ 8 giây)'
      );
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ProviderCallError(
        'TIMEOUT',
        'Không gọi được dịch vụ dịch từ mạng này (hết thời gian chờ 8 giây)'
      );
    }
    throw new ProviderCallError('NETWORK_BLOCKED', 'Không gọi được dịch vụ dịch từ mạng này');
  } finally {
    clearTimeout(timerId);
  }
}

async function translateSingleChunkViaMyMemory(
  chunk: string,
  direction: TranslateDirection,
  email: string,
  fetchImpl: typeof fetch
): Promise<string> {
  const langPair = direction === 'vi-th' ? 'vi|th' : 'th|vi';
  const deParam = email ? `&de=${encodeURIComponent(email)}` : '';
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    chunk
  )}&langpair=${encodeURIComponent(langPair)}${deParam}`;

  const res = await fetchWithTimeout(url, { method: 'GET' }, fetchImpl);
  recordMyMemoryChars(chunk.length, email);

  if (res.status === 429) {
    throw new ProviderCallError('QUOTA_EXCEEDED', 'Hết lượt dịch hôm nay, dùng Sổ cụm từ');
  }
  if (!res.ok) {
    throw new ProviderCallError('NETWORK_BLOCKED', 'Không gọi được dịch vụ dịch từ mạng này');
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new ProviderCallError('NETWORK_BLOCKED', 'Không gọi được dịch vụ dịch từ mạng này');
  }

  const record = data as {
    responseStatus?: number | string;
    responseData?: { translatedText?: string };
    responseDetails?: string;
  };

  if (Number(record?.responseStatus) === 429) {
    throw new ProviderCallError('QUOTA_EXCEEDED', 'Hết lượt dịch hôm nay, dùng Sổ cụm từ');
  }

  const translated = (record?.responseData?.translatedText || '').trim();
  const details = (record?.responseDetails || '').toUpperCase();
  const upperTranslated = translated.toUpperCase();

  if (
    upperTranslated.includes('MYMEMORY WARNING') ||
    details.includes('MYMEMORY WARNING') ||
    upperTranslated.includes('YOU USED ALL AVAILABLE FREE TRANSLATIONS')
  ) {
    throw new ProviderCallError('QUOTA_EXCEEDED', 'Hết lượt dịch hôm nay, dùng Sổ cụm từ');
  }

  if (!translated || Number(record?.responseStatus || 200) >= 400) {
    throw new ProviderCallError('NETWORK_BLOCKED', 'Không gọi được dịch vụ dịch từ mạng này');
  }

  if (normalizeSearchText(translated) === normalizeSearchText(chunk)) {
    throw new ProviderCallError('NETWORK_BLOCKED', 'Không gọi được dịch vụ dịch từ mạng này');
  }

  return translated;
}

async function translateViaMyMemory(
  text: string,
  direction: TranslateDirection,
  email: string,
  fetchImpl: typeof fetch
): Promise<string> {
  const chunks = splitTextIntoUtf8Chunks(text, MYMEMORY_CHUNK_MAX_BYTES);
  const parts: string[] = [];
  for (const chunk of chunks) {
    const out = await translateSingleChunkViaMyMemory(chunk, direction, email, fetchImpl);
    parts.push(out);
  }
  return direction === 'vi-th' ? parts.join('') : parts.join(' ');
}

async function translateViaAzureF0(
  text: string,
  direction: TranslateDirection,
  config: AzureTranslationConfig,
  fetchImpl: typeof fetch
): Promise<string> {
  const key = (config.key || '').trim();
  const region = (config.region || '').trim();
  if (!config.enabled || !key || !region) {
    throw new ProviderCallError('NETWORK_BLOCKED', 'Azure chưa được bật');
  }

  const from = direction === 'vi-th' ? 'vi' : 'th';
  const to = direction === 'vi-th' ? 'th' : 'vi';
  const url = `https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=${encodeURIComponent(
    from
  )}&to=${encodeURIComponent(to)}`;

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Ocp-Apim-Subscription-Region': region,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([{ Text: text }]),
    },
    fetchImpl
  );

  if (res.status === 429) {
    throw new ProviderCallError('QUOTA_EXCEEDED', 'Hết lượt dịch hôm nay, dùng Sổ cụm từ');
  }
  if (!res.ok) {
    throw new ProviderCallError('NETWORK_BLOCKED', 'Không gọi được dịch vụ dịch từ mạng này');
  }

  let payload: unknown;
  try {
    payload = await res.json();
  } catch {
    throw new ProviderCallError('NETWORK_BLOCKED', 'Không gọi được dịch vụ dịch từ mạng này');
  }

  const first = Array.isArray(payload) ? (payload[0] as { translations?: Array<{ text?: string }> }) : null;
  const translated = (first?.translations?.[0]?.text || '').trim();

  if (!translated || normalizeSearchText(translated) === normalizeSearchText(text)) {
    throw new ProviderCallError('NETWORK_BLOCKED', 'Không gọi được dịch vụ dịch từ mạng này');
  }

  return translated;
}

export interface TranslateInAppParams {
  text: string;
  direction: TranslateDirection;
  phrases: MergedPhraseItem[];
  isOnline?: boolean;
  azureConfig?: AzureTranslationConfig;
  reverseCheck?: boolean;
  myMemoryEmail?: string;
  fetchImpl?: typeof fetch;
}

export async function translateInApp({
  text,
  direction,
  phrases,
  isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true,
  azureConfig,
  reverseCheck = true,
  myMemoryEmail,
  fetchImpl = fetch,
}: TranslateInAppParams): Promise<TranslateResult> {
  const trimmed = (text || '').trim().slice(0, MAX_TRANSLATE_INPUT_CHARS);
  if (!trimmed) {
    return {
      ok: false,
      code: 'EMPTY',
      message: 'Hãy nhập câu cần dịch trước.',
    };
  }

  // Step 2a: Exact or close match in offline phrasebook (no network)
  const phraseMatch = findPhrasebookMatch(trimmed, direction, phrases);
  if (phraseMatch) {
    return {
      ok: true,
      source: 'phrasebook',
      badge: 'Từ sổ cụm từ',
      isMachine: false,
      translatedText: direction === 'vi-th' ? phraseMatch.th : phraseMatch.vi,
      pronunciation: phraseMatch.pronunciation || undefined,
      matchedItem: phraseMatch,
    };
  }

  // Step 2b: Local translation cache in localStorage (works offline)
  const cached = lookupCachedTranslation(trimmed, direction);
  if (cached) {
    return {
      ok: true,
      source: 'cache',
      badge: 'Đã dịch trước đó',
      isMachine: cached.isMachine,
      providerNote: cached.providerNote,
      translatedText: cached.translatedText,
      pronunciation: cached.pronunciation,
      backTranslation: cached.backTranslation,
    };
  }

  // Step 2c: Browser call only when online
  if (!isOnline) {
    return {
      ok: false,
      code: 'OFFLINE',
      message: 'Cần mạng để dịch câu mới. Dùng Sổ cụm từ offline',
    };
  }

  const email = (myMemoryEmail ?? loadMyMemoryEmail()).trim();
  const canUseAzure = Boolean(
    azureConfig?.enabled && azureConfig.key?.trim() && azureConfig.region?.trim()
  );

  let translatedText = '';
  let usedProvider: 'azure' | 'mymemory' = 'mymemory';

  if (canUseAzure && azureConfig) {
    try {
      translatedText = await translateViaAzureF0(trimmed, direction, azureConfig, fetchImpl);
      usedProvider = 'azure';
    } catch {
      // Azure F0 is optional; silently fall back to MyMemory
      usedProvider = 'mymemory';
    }
  }

  if (!translatedText) {
    try {
      translatedText = await translateViaMyMemory(trimmed, direction, email, fetchImpl);
      usedProvider = 'mymemory';
    } catch (err) {
      if (err instanceof ProviderCallError) {
        return {
          ok: false,
          code: err.code,
          message: err.message,
        };
      }
      return {
        ok: false,
        code: 'NETWORK_BLOCKED',
        message: 'Không gọi được dịch vụ dịch từ mạng này',
      };
    }
  }

  // Optional reverse translation check for vi -> th (ON by default)
  let backTranslation: string | undefined;
  let backTranslationWarning: string | undefined;

  if (direction === 'vi-th' && reverseCheck && translatedText) {
    if (usedProvider === 'azure' && canUseAzure && azureConfig) {
      try {
        backTranslation = await translateViaAzureF0(
          translatedText,
          'th-vi',
          azureConfig,
          fetchImpl
        );
      } catch {
        // Fallback to MyMemory for reverse check
      }
    }
    if (!backTranslation) {
      try {
        backTranslation = await translateViaMyMemory(translatedText, 'th-vi', email, fetchImpl);
      } catch (err) {
        if (err instanceof ProviderCallError && err.code === 'QUOTA_EXCEEDED') {
          backTranslationWarning = 'Không đủ lượt kiểm tra dịch ngược hôm nay.';
        } else {
          backTranslationWarning = 'Không kiểm tra được dịch ngược lúc này.';
        }
      }
    }
  }

  const providerNote = 'mẫu – hãy thử';
  storeCachedTranslation(trimmed, direction, {
    translatedText,
    backTranslation,
    isMachine: true,
    providerNote,
  });

  return {
    ok: true,
    source: usedProvider,
    badge: 'Dịch máy, có thể sai',
    isMachine: true,
    providerNote,
    translatedText,
    backTranslation,
    backTranslationWarning,
  };
}
