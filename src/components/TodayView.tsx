import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, ExternalLink, MapPin } from 'lucide-react';
import { addDaysISO, formatDateVN, getTripDayNumber } from '../lib/formatters';
import type { ItineraryDay, ItineraryStop, Place, TripSettings } from '../types/trip';
import type { AddressCardData } from './AddressCardModal';
import { ThaiKanokCard } from './BangkokMotifs';

interface TodayViewProps {
  settings: TripSettings;
  itineraryDays: ItineraryDay[];
  places: Place[];
  onToggleStop: (day: ItineraryDay, stopId: string) => void;
  onOpenAddressCard: (data: AddressCardData) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  settings,
  itineraryDays,
  places,
  onToggleStop,
  onOpenAddressCard,
}) => {
  const autoDay = getTripDayNumber(settings.startDate);
  const [selectedDayNum, setSelectedDayNum] = useState<number>(autoDay ?? 1);

  const placeMap = useMemo(() => {
    const map = new Map<string, Place>();
    places.forEach((p) => map.set(p.id, p));
    return map;
  }, [places]);

  const currentDay =
    itineraryDays.find((d) => d.dayNumber === selectedDayNum) ?? itineraryDays[0];

  const dayDateStr = formatDateVN(addDaysISO(settings.startDate, selectedDayNum - 1));

  const buildAddressPayload = (stop: ItineraryStop, place?: Place): AddressCardData => ({
    name: place?.name || stop.title,
    nameZh: place?.nameZh || '',
    address: place?.address || 'Bangkok, Thái Lan',
    addressZh: place?.addressZh || '',
    hours: stop.hours || place?.hours,
    priceNote: stop.priceNote || place?.priceNote,
  });

  return (
    <div className="space-y-4">
      <ThaiKanokCard className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#D4A437] tabular-nums">
              {autoDay === selectedDayNum
                ? `Hôm nay (${dayDateStr}) · Tự động chọn theo ngày khởi hành`
                : `Đang xem Ngày ${selectedDayNum} · ${dayDateStr}`}
            </p>
            <h2 className="font-serif-display text-xl font-bold text-[#F8FAFC] mt-0.5">
              {currentDay ? currentDay.title : 'Lịch trình trong ngày'}
            </h2>
          </div>
        </div>

        {/* Day 1..5 selector */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[1, 2, 3, 4, 5].map((num) => {
            const dStr = formatDateVN(addDaysISO(settings.startDate, num - 1)).slice(0, 5);
            const active = selectedDayNum === num;
            return (
              <button
                key={num}
                type="button"
                onClick={() => setSelectedDayNum(num)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 border tabular-nums ${
                  active
                    ? 'bg-[#D4A437] border-[#D4A437] text-[#0B1220]'
                    : 'bg-[#162238] border-[#24324A] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Ngày {num} · {dStr}
              </button>
            );
          })}
        </div>

        {currentDay?.summary && (
          <p className="text-sm text-[#94A3B8] leading-relaxed">{currentDay.summary}</p>
        )}
      </ThaiKanokCard>

      {!currentDay || currentDay.stops.length === 0 ? (
        <ThaiKanokCard className="p-6 text-center text-sm text-[#94A3B8]">
          Chưa có điểm đến nào cho ngày này. Bạn có thể thêm ở mục Lịch trình.
        </ThaiKanokCard>
      ) : (
        <div className="space-y-3">
          {currentDay.stops.map((stop) => {
            const linkedPlace = stop.placeId ? placeMap.get(stop.placeId) : undefined;
            const payload = buildAddressPayload(stop, linkedPlace);
            const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${payload.name} ${payload.addressZh || payload.address} Bangkok Thailand`
            )}`;

            return (
              <ThaiKanokCard key={stop.id} className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleStop(currentDay, stop.id)}
                    aria-label={stop.done ? 'Bỏ đánh dấu đã xong' : 'Đánh dấu đã xong'}
                    className="min-w-[44px] min-h-[44px] -ml-1.5 -mt-1.5 flex items-center justify-center shrink-0"
                  >
                    {stop.done ? (
                      <CheckCircle2 className="w-6 h-6 text-[#2BA68A]" />
                    ) : (
                      <Circle className="w-6 h-6 text-[#D4A437]" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#D4A437] tabular-nums">
                      <span className="font-semibold">{stop.time || 'Trong ngày'}</span>
                      {(stop.hours || linkedPlace?.hours) && (
                        <>
                          <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                          <span className="text-[#94A3B8]">
                            Giờ: {stop.hours || linkedPlace?.hours}
                          </span>
                        </>
                      )}
                    </div>

                    <h3
                      className={`text-base font-semibold ${
                        stop.done ? 'line-through text-[#94A3B8]' : 'text-[#F8FAFC]'
                      }`}
                    >
                      {stop.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#94A3B8]">
                      <span>Giá: {stop.priceNote || linkedPlace?.priceNote || 'Theo thực tế'}</span>
                      {linkedPlace && !linkedPlace.verified && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#FBBF24] font-medium">Chưa xác minh</span>
                        </>
                      )}
                    </div>

                    {stop.note && <p className="text-xs text-[#94A3B8] pt-0.5">{stop.note}</p>}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenAddressCard(payload)}
                    className="min-h-[44px] flex-1 min-w-[140px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] font-semibold text-xs px-3 flex items-center justify-center gap-1.5 transition"
                  >
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span>Thẻ địa chỉ</span>
                  </button>

                  <a href={gmapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-medium text-[#F8FAFC] flex items-center justify-center gap-1.5 transition"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#D4A437]" />
                  </a>
                </div>
              </ThaiKanokCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
