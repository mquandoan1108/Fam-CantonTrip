import type { ActorId } from '../types/trip';

export function formatVND(value: number): string {
  const rounded = Math.round(value || 0);
  return `${new Intl.NumberFormat('vi-VN').format(rounded)} ₫`;
}

export function formatCompactVND(value: number): string {
  const num = Math.round(value || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs === 0) return '0 ₫';
  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    const formatted = new Intl.NumberFormat('vi-VN', {
      maximumFractionDigits: 2,
    }).format(Math.round(millions * 100) / 100);
    return `${sign}${formatted} tr`;
  }
  if (abs >= 1_000) {
    const thousands = abs / 1_000;
    const formatted = new Intl.NumberFormat('vi-VN', {
      maximumFractionDigits: 1,
    }).format(Math.round(thousands * 10) / 10);
    return `${sign}${formatted} k`;
  }
  return `${num} ₫`;
}

export function formatTHB(value: number): string {
  const rounded = Math.round((value || 0) * 100) / 100;
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(rounded)} ฿`;
}

export function formatCNY(value: number): string {
  return formatTHB(value);
}

export function formatDateVN(isoDate: string): string {
  if (!isoDate) return 'Chưa có';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatDateTimeVN(epochMs: number): string {
  if (!epochMs) return 'Chưa cập nhật';
  const d = new Date(epochMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${min} · ${dd}/${mm}/${yyyy}`;
}

export function formatDateTimeFullVN(epochMs: number): string {
  if (!epochMs) return 'Chưa cập nhật';
  const d = new Date(epochMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${min}:${ss} · ${dd}/${mm}/${yyyy}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getTripDayNumber(startDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (!match) return null;
  const start = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays >= 0 && diffDays <= 4) {
    return diffDays + 1;
  }
  return null;
}

export function getDaysUntilTrip(startDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (!match) return 0;
  const start = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getActorFromEmail(email: string | null | undefined): ActorId | null {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  if (normalized === 'doanminhquan1108@gmail.com') return 'quan';
  if (normalized === 'luongtieuvy123@gmail.com') return 'vy';
  return null;
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  return getActorFromEmail(email) !== null;
}
