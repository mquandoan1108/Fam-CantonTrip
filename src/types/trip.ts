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

export type CurrencyCode = 'THB' | 'VND';
export type BookingType = 'flight' | 'hotel' | 'ticket' | 'visa' | 'other';
export type BookingStatus = 'pending' | 'booked' | 'paid' | 'cancelled';
export type PlaceCategory = 'eat' | 'sight' | 'hotel';
export type SyncStatus = 'offline' | 'syncing' | 'synced';

export type ModuleId =
  | 'overview'
  | 'today'
  | 'itinerary'
  | 'expenses'
  | 'flights'
  | 'ticket_prices'
  | 'hotels'
  | 'bookings'
  | 'places'
  | 'checklist'
  | 'fx'
  | 'phrases'
  | 'communicate'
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
  visa: 'Nhập cảnh / Visa',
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
  visa: 'Nhập cảnh / TDAC',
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

export interface ProviderTemplate {
  id: string;
  name: string;
  urlTemplate: string;
  mode: 'prefill' | 'manual';
}

export interface TripSettings extends AuditFields {
  startDate: string; // YYYY-MM-DD
  durationNights?: number; // Số đêm lưu trú (mặc định 2 đêm cho chuyến 3N2Đ)
  fxThbVnd: number;
  fxUpdatedAt: number; // epoch ms
  budgetTarget: number;
  budgetCap: number;
  flightProviders?: ProviderTemplate[];
  hotelProviders?: ProviderTemplate[];
  azureEnabled?: boolean;
  azureKey?: string;
  azureRegion?: string;
}

export interface BudgetLine extends AuditFields {
  id: string;
  categoryKey: CategoryKey;
  label: string;
  plannedVND: number;
  capVND?: number; // Trần ngân sách cho từng hạng mục (tùy chọn)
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
  nameTh: string;
  address: string;
  addressTh: string;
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
  th: string;
  pronunciation: string;
  note?: string;
}

export type CommCategoryKey =
  | 'greetings'
  | 'dining'
  | 'shopping'
  | 'taxi'
  | 'hotel'
  | 'payment'
  | 'emergency'
  | 'directions';

export interface UserPhrase extends AuditFields {
  id: string;
  vi: string;
  th: string;
  pronunciation: string;
  category: CommCategoryKey;
  machine?: boolean;
}

export interface MergedPhraseItem {
  id: string;
  vi: string;
  th: string;
  pronunciation: string;
  category: CommCategoryKey;
  source: 'bank' | 'legacy' | 'custom';
  machine?: boolean;
  customRecord?: UserPhrase;
}

export interface TranslateProviderTemplate {
  id: string;
  name: string;
  urlTemplate: string;
  mode: 'prefill' | 'manual';
  thCode?: 'th';
}

export interface FlightPricePoint {
  priceVND: number;
  foundAt: number;
  provider: string;
}

export interface FlightQuote extends AuditFields {
  id: string;
  from: string;
  to: string;
  departDate: string;
  returnDate: string;
  adults: number;
  provider: string;
  airline: string;
  outboundDepartTime: string;
  outboundArriveTime: string;
  inboundDepartTime: string;
  inboundArriveTime: string;
  direct: boolean;
  checkedBaggageIncluded: boolean;
  priceVND: number;
  nightRoomExtraVND: number;
  link: string;
  note: string;
  pinned: boolean;
  foundAt: number;
  userEntered: boolean;
  priceHistory: FlightPricePoint[];
}

export interface HotelPricePoint {
  pricePerNightTHB: number;
  fxRate: number;
  totalVND: number;
  recordedAt: number;
  platform: string;
}

export interface HotelQuote extends AuditFields {
  id: string;
  name: string;
  area: string;
  distanceKm: number;
  pricePerNightTHB: number; // 0 = chưa nhập giá
  nights: number;
  rating: string;
  ratingSource: string;
  reviewCount: number;
  platform: string;
  cancellationPolicy: string;
  breakfastIncluded: boolean;
  link: string;
  note: string;
  verified: boolean;
  userEntered: boolean;
  foundAt: number;
  priceHistory: HotelPricePoint[];
}
