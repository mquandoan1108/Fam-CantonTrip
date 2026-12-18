import type { Timestamp } from 'firebase/firestore';

export type ActorId = 'quan' | 'vy';

export type CategoryKey =
  | 'flight'
  | 'visa'
  | 'hotel'
  | 'food'
  | 'sight'
  | 'transport'
  | 'esim_ins'
  | 'shopping'
  | 'reserve';

export type CurrencyCode = 'CNY' | 'VND';
export type BookingType = 'flight' | 'hotel' | 'ticket' | 'visa' | 'other';
export type BookingStatus = 'pending' | 'booked' | 'paid' | 'cancelled';
export type PlaceCategory = 'eat' | 'sight' | 'hotel';
export type SyncStatus = 'offline' | 'syncing' | 'synced';

export type ModuleId =
  | 'overview'
  | 'today'
  | 'itinerary'
  | 'expenses'
  | 'bookings'
  | 'places'
  | 'checklist'
  | 'fx'
  | 'phrases'
  | 'log'
  | 'settings';

export const ALLOWED_EMAILS = [
  'doanminhquan1108@gmail.com',
  'luongtieuvy123@gmail.com',
] as const;

export const ACTOR_NAMES: Record<ActorId, string> = {
  quan: 'Quân',
  vy: 'Vy',
};

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  flight: 'Vé bay',
  visa: 'Visa',
  hotel: 'Khách sạn',
  food: 'Ăn uống',
  sight: 'Tham quan',
  transport: 'Di chuyển',
  esim_ins: 'eSIM & Bảo hiểm',
  shopping: 'Mua sắm',
  reserve: 'Dự phòng',
};

export const BOOKING_TYPE_LABELS: Record<BookingType, string> = {
  flight: 'Chuyến bay',
  hotel: 'Khách sạn',
  ticket: 'Vé tham quan',
  visa: 'Visa',
  other: 'Khác',
};

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Chưa đặt',
  booked: 'Đã giữ chỗ',
  paid: 'Đã thanh toán',
  cancelled: 'Đã hủy',
};

export const PLACE_CATEGORY_LABELS: Record<PlaceCategory, string> = {
  eat: 'Ăn uống',
  sight: 'Tham quan',
  hotel: 'Khách sạn',
};

export interface AuditFields {
  createdBy: ActorId;
  updatedBy: ActorId;
  updatedAt?: Timestamp | number | null;
}

export interface TripSettings extends AuditFields {
  startDate: string; // YYYY-MM-DD
  fxCnyVnd: number;
  fxUpdatedAt: number; // epoch ms
  budgetTarget: number;
  budgetCap: number;
}

export interface BudgetLine extends AuditFields {
  id: string;
  categoryKey: CategoryKey;
  label: string;
  plannedVND: number;
  order: number;
}

export interface Expense extends AuditFields {
  id: string;
  title: string;
  category: CategoryKey;
  amount: number;
  currency: CurrencyCode;
  fxRateUsed: number;
  amountVND: number;
  paidBy: ActorId;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface ItineraryStop {
  id: string;
  time: string;
  title: string;
  placeId: string;
  hours: string;
  priceNote: string;
  note: string;
  done: boolean;
}

export interface ItineraryDay extends AuditFields {
  id: string;
  dayNumber: number;
  title: string;
  summary: string;
  stops: ItineraryStop[];
}

export interface Booking extends AuditFields {
  id: string;
  type: BookingType;
  title: string;
  provider: string;
  confirmationCode: string;
  dateFrom: string;
  dateTo: string;
  amountVND: number;
  status: BookingStatus;
  note: string;
}

export interface Place extends AuditFields {
  id: string;
  name: string;
  nameZh: string;
  address: string;
  addressZh: string;
  category: PlaceCategory;
  priceNote: string;
  hours: string;
  rating: string;
  source: string;
  verified: boolean;
  done: boolean;
}

export interface ChecklistItem extends AuditFields {
  id: string;
  title: string;
  category: string;
  done: boolean;
  assignee: 'both' | ActorId;
  order: number;
}

export interface TripNote extends AuditFields {
  id: string;
  title: string;
  content: string;
}

export interface ActivityLogEntry extends AuditFields {
  id: string;
  actor: ActorId;
  actorEmail: string;
  action: 'create' | 'update' | 'delete' | 'toggle' | 'seed';
  module: string;
  summary: string;
  clientTimestamp: number;
}

export interface PhraseItem {
  id: string;
  category: 'taxi' | 'dining' | 'directions' | 'shopping' | 'payment';
  vi: string;
  zh: string;
  pinyin: string;
  note?: string;
}
