import type { FlightQuote, ProviderTemplate } from '../types/trip';

export function formatYYMMDD(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
  if (!match) return '';
  return `${match[1].slice(2)}${match[2]}${match[3]}`;
}

export function buildProviderUrl(
  template: string,
  params: Record<string, string>
): string | null {
  if (!template || typeof template !== 'string') return null;
  let result = template.trim();
  for (const [key, value] of Object.entries(params)) {
    result = result.split(`{${key}}`).join(value);
  }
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

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

/**
 * Cảnh báo chuyến đêm nếu giờ đến < 06:00 hoặc giờ đi về >= 22:00
 */
export function isNightFlight(
  outboundArriveTime: string,
  inboundDepartTime: string
): boolean {
  const arrMins = parseTimeToMinutes(outboundArriveTime);
  if (arrMins !== null && arrMins < 6 * 60) {
    return true;
  }
  const retDepMins = parseTimeToMinutes(inboundDepartTime);
  if (retDepMins !== null && retDepMins >= 22 * 60) {
    return true;
  }
  return false;
}

export function getFlightEffectivePrice(quote: FlightQuote): number {
  return Math.max(0, Math.round(quote.priceVND || 0)) + Math.max(0, Math.round(quote.nightRoomExtraVND || 0));
}

export function calcHotelTotalVND(
  pricePerNightTHB: number,
  nights: number,
  fxThbVnd: number
): number {
  if (!pricePerNightTHB || pricePerNightTHB <= 0 || !nights || nights <= 0 || !fxThbVnd || fxThbVnd <= 0) {
    return 0;
  }
  return Math.round(pricePerNightTHB * nights * fxThbVnd);
}

export function sanitizeProviderList(
  input: ProviderTemplate[] | undefined,
  fallback: ProviderTemplate[]
): ProviderTemplate[] {
  if (!Array.isArray(input) || input.length === 0) {
    return fallback;
  }
  return input.slice(0, 15).map((p, idx) => ({
    id: (p.id || `prov_${idx + 1}`).slice(0, 40),
    name: (p.name || 'Nhà cung cấp').trim().slice(0, 80) || 'Nhà cung cấp',
    urlTemplate: (p.urlTemplate || '').trim().slice(0, 400),
    mode: p.mode === 'manual' ? 'manual' : 'prefill',
  }));
}

export function getFlightRouteKey(q: Pick<FlightQuote, 'airline' | 'outboundDepartTime' | 'inboundDepartTime'>): string {
  const airline = (q.airline || '').trim().toLowerCase();
  const outDep = (q.outboundDepartTime || '').trim();
  const inDep = (q.inboundDepartTime || '').trim();
  return `${airline}|${outDep}|${inDep}`;
}
