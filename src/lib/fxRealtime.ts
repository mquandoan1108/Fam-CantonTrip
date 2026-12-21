export interface RealtimeFxResult {
  rate: number;
  source: string;
  fetchedAt: number;
}

async function fetchWithTimeout(url: string, timeoutMs = 5000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRealtimeThbVnd(): Promise<RealtimeFxResult> {
  // Primary source: Open ExchangeRate-API (CORS enabled, keyless)
  try {
    const res = await fetchWithTimeout('https://open.er-api.com/v6/latest/THB');
    if (res.ok) {
      const data = (await res.json()) as {
        result?: string;
        rates?: Record<string, number>;
      };
      const vnd = data?.rates?.VND;
      if (typeof vnd === 'number' && Number.isFinite(vnd) && vnd > 100 && vnd < 10_000) {
        return {
          rate: Math.round(vnd),
          source: 'ExchangeRate-API (Realtime)',
          fetchedAt: Date.now(),
        };
      }
    }
  } catch {
    // Fall through to secondary source
  }

  // Secondary source: Currency API via jsDelivr CDN
  const fallbackRes = await fetchWithTimeout(
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/thb.json'
  );
  if (!fallbackRes.ok) {
    throw new Error('Không thể lấy tỷ giá THB trực tuyến.');
  }
  const fallbackData = (await fallbackRes.json()) as {
    thb?: Record<string, number>;
  };
  const fallbackVnd = fallbackData?.thb?.vnd;
  if (
    typeof fallbackVnd !== 'number' ||
    !Number.isFinite(fallbackVnd) ||
    fallbackVnd <= 100 ||
    fallbackVnd >= 10_000
  ) {
    throw new Error('Dữ liệu tỷ giá trả về không hợp lệ.');
  }

  return {
    rate: Math.round(fallbackVnd),
    source: 'Currency-API CDN (Realtime)',
    fetchedAt: Date.now(),
  };
}

export const fetchRealtimeCnyVnd = fetchRealtimeThbVnd;
