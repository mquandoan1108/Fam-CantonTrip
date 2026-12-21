import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const HOST = '0.0.0.0';
const ALLOWED_ROUTES = new Set(['SGN-BKK', 'BKK-SGN']);

interface GroundedFarePayload {
  price_vnd: number | null;
  airline: string | null;
  source_url: string | null;
  sources: Array<{ url: string; title?: string }>;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function formatDateVNFromIso(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractFirstJsonObject(text: string): string | null {
  const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    const inner = fencedMatch[1].trim();
    const start = inner.indexOf('{');
    const end = inner.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return inner.slice(start, end + 1);
    }
  }

  let depth = 0;
  let startIdx = -1;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      if (depth === 0) startIdx = i;
      depth += 1;
    } else if (ch === '}') {
      if (depth > 0) {
        depth -= 1;
        if (depth === 0 && startIdx !== -1) {
          return text.slice(startIdx, i + 1);
        }
      }
    }
  }

  return null;
}

function parseFareJson(rawText: string): {
  price_vnd: number | null;
  airline: string | null;
  source_url: string | null;
} {
  const empty = { price_vnd: null, airline: null, source_url: null };
  if (!rawText) return empty;

  const jsonSnippet = extractFirstJsonObject(rawText);
  if (!jsonSnippet) return empty;

  try {
    const parsed: unknown = JSON.parse(jsonSnippet);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return empty;
    }

    const record = parsed as Record<string, unknown>;
    const rawPrice = record.price_vnd;
    const rawAirline = record.airline;
    const rawUrl = record.source_url;

    const validPrice =
      typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice > 0
        ? Math.round(rawPrice)
        : null;

    const validAirline =
      typeof rawAirline === 'string' && rawAirline.trim().length > 0
        ? rawAirline.trim().slice(0, 120)
        : null;

    const validUrl = isSafeHttpUrl(rawUrl) ? rawUrl.trim() : null;

    // Never accept a price without a valid source URL
    if (validPrice === null || validUrl === null) {
      return {
        price_vnd: null,
        airline: null,
        source_url: null,
      };
    }

    return {
      price_vnd: validPrice,
      airline: validAirline,
      source_url: validUrl,
    };
  } catch {
    return empty;
  }
}

function extractUrlCitations(
  steps: unknown
): Array<{ url: string; title?: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  if (!Array.isArray(steps)) return sources;

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: unknown; content?: unknown };
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;

    for (const block of s.content) {
      if (!block || typeof block !== 'object') continue;
      const b = block as { type?: unknown; annotations?: unknown };
      if (b.type !== 'text' || !Array.isArray(b.annotations)) continue;

      for (const ann of b.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const a = ann as { type?: unknown; url?: unknown; title?: unknown };
        if (a.type === 'url_citation' && isSafeHttpUrl(a.url)) {
          const url = a.url.trim();
          if (!seen.has(url)) {
            seen.add(url);
            sources.push({
              url,
              title: typeof a.title === 'string' ? a.title : undefined,
            });
          }
        }
      }
    }
  }

  return sources;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/ticket-prices', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const from = typeof body.from === 'string' ? body.from.trim().toUpperCase() : '';
    const to = typeof body.to === 'string' ? body.to.trim().toUpperCase() : '';
    const date = typeof body.date === 'string' ? body.date.trim() : '';

    const routeKey = `${from}-${to}`;
    if (!ALLOWED_ROUTES.has(routeKey) || !isValidIsoDate(date)) {
      res.status(400).json({
        error: 'Thông tin chặng bay hoặc ngày bay không hợp lệ.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Máy chủ chưa được cấu hình GEMINI_API_KEY.',
      });
      return;
    }

    const dateVN = formatDateVNFromIso(date);
    const prompt = [
      `Tìm giá vé máy bay một chiều hạng phổ thông rẻ nhất cho 1 người lớn từ ${from} đến ${to} vào ngày ${dateVN} (${date}), quy đổi hoặc niêm yết theo VND.`,
      'Hãy ưu tiên kết quả tìm kiếm trực tuyến mới nhất có nêu rõ giá cụ thể, hãng hàng không và đường dẫn trang nguồn (URL bắt đầu bằng https:// hoặc http://).',
      'Chỉ dùng thông tin bạn chắc chắn. Nếu không chắc, trả null.',
      'Nếu không tìm thấy giá cụ thể kèm nguồn URL hợp lệ cho đúng chặng và ngày này, hãy trả price_vnd = null.',
      'Chỉ trả về đúng một khối JSON duy nhất trong phần văn bản theo cấu trúc sau, không thêm giải thích dài:',
      '{"price_vnd": number|null, "airline": string|null, "source_url": string|null}',
    ].join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const outputText =
        typeof interaction.output_text === 'string' ? interaction.output_text : '';
      const parsed = parseFareJson(outputText);
      const sources = extractUrlCitations(interaction.steps);

      const payload: GroundedFarePayload = {
        price_vnd: parsed.price_vnd,
        airline: parsed.airline,
        source_url: parsed.source_url,
        sources,
      };

      res.status(200).json(payload);
    } catch (err) {
      console.error('[ticket-prices] Gemini API error:', err instanceof Error ? err.message : err);
      res.status(502).json({
        error: 'Không thể tra cứu giá vé lúc này. Vui lòng thử lại sau hoặc nhập tay.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'Không tìm thấy API.' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
