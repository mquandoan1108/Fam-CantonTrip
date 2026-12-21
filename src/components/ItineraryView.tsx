import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Edit3, MapPin, Plus, Trash2, X } from 'lucide-react';
import { addDaysISO, formatDateVN } from '../lib/formatters';
import type { ItineraryDay, ItineraryStop, Place, TripSettings } from '../types/trip';
import type { AddressCardData } from './AddressCardModal';
import { ThaiKanokCard } from './BangkokMotifs';

interface ItineraryViewProps {
  settings: TripSettings;
  itineraryDays: ItineraryDay[];
  places: Place[];
  onUpdateDayStops: (
    day: ItineraryDay,
    stops: ItineraryStop[],
    summary: string,
    action?: 'create' | 'update' | 'delete' | 'toggle'
  ) => void;
  onOpenAddressCard: (data: AddressCardData) => void;
}

export const ItineraryView: React.FC<ItineraryViewProps> = ({
  settings,
  itineraryDays,
  places,
  onUpdateDayStops,
  onOpenAddressCard,
}) => {
  const [editingDay, setEditingDay] = useState<ItineraryDay | null>(null);
  const [editingStop, setEditingStop] = useState<ItineraryStop | null>(null);

  const [time, setTime] = useState('09:00');
  const [title, setTitle] = useState('');
  const [placeId, setPlaceId] = useState('');
  const [hours, setHours] = useState('');
  const [priceNote, setPriceNote] = useState('');
  const [note, setNote] = useState('');

  const placeMap = useMemo(() => {
    const map = new Map<string, Place>();
    places.forEach((p) => map.set(p.id, p));
    return map;
  }, [places]);

  const openAddModal = (day: ItineraryDay) => {
    setEditingDay(day);
    setEditingStop(null);
    setTime('09:00');
    setTitle('');
    setPlaceId('');
    setHours('');
    setPriceNote('');
    setNote('');
  };

  const openEditModal = (day: ItineraryDay, stop: ItineraryStop) => {
    setEditingDay(day);
    setEditingStop(stop);
    setTime(stop.time);
    setTitle(stop.title);
    setPlaceId(stop.placeId);
    setHours(stop.hours);
    setPriceNote(stop.priceNote);
    setNote(stop.note);
  };

  const handleSelectPlace = (pid: string) => {
    setPlaceId(pid);
    const found = placeMap.get(pid);
    if (found) {
      if (!title.trim()) setTitle(found.name);
      if (!hours.trim()) setHours(found.hours);
      if (!priceNote.trim()) setPriceNote(found.priceNote);
    }
  };

  const handleSaveStop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDay || !title.trim()) return;

    if (editingStop) {
      const nextStops = editingDay.stops.map((s) =>
        s.id === editingStop.id
          ? {
              ...s,
              time: time.trim(),
              title: title.trim(),
              placeId,
              hours: hours.trim(),
              priceNote: priceNote.trim(),
              note: note.trim(),
            }
          : s
      );
      onUpdateDayStops(
        editingDay,
        nextStops,
        `Sửa điểm "${title.trim()}" (Ngày ${editingDay.dayNumber})`,
        'update'
      );
    } else {
      const newStop: ItineraryStop = {
        id: `s_${Date.now().toString(36)}`,
        time: time.trim() || 'Trong ngày',
        title: title.trim(),
        placeId,
        hours: hours.trim(),
        priceNote: priceNote.trim(),
        note: note.trim(),
        done: false,
      };
      onUpdateDayStops(
        editingDay,
        [...editingDay.stops, newStop],
        `Thêm điểm "${newStop.title}" vào Ngày ${editingDay.dayNumber}`,
        'create'
      );
    }
    setEditingDay(null);
  };

  const handleToggle = (day: ItineraryDay, stop: ItineraryStop) => {
    const nextDone = !stop.done;
    const nextStops = day.stops.map((s) => (s.id === stop.id ? { ...s, done: nextDone } : s));
    onUpdateDayStops(
      day,
      nextStops,
      `${nextDone ? 'Hoàn thành' : 'Mở lại'} "${stop.title}" (Ngày ${day.dayNumber})`,
      'toggle'
    );
  };

  const handleDelete = (day: ItineraryDay, stop: ItineraryStop) => {
    const nextStops = day.stops.filter((s) => s.id !== stop.id);
    onUpdateDayStops(
      day,
      nextStops,
      `Xóa điểm "${stop.title}" khỏi Ngày ${day.dayNumber}`,
      'delete'
    );
  };

  return (
    <div className="space-y-4">
      {itineraryDays.map((day) => {
        const dayDate = formatDateVN(addDaysISO(settings.startDate, day.dayNumber - 1));
        const doneCount = day.stops.filter((s) => s.done).length;

        return (
          <ThaiKanokCard key={day.id} className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[#24324A]">
              <div>
                <p className="text-xs font-medium text-[#D4A437] tabular-nums">
                  Ngày {day.dayNumber} · {dayDate} · {doneCount}/{day.stops.length} điểm xong
                </p>
                <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC] mt-0.5">
                  {day.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openAddModal(day)}
                disabled={day.stops.length >= 25}
                className="min-h-[44px] px-3 rounded-xl bg-[#162238] hover:bg-[#1C2B45] border border-[#24324A] text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5 shrink-0 transition"
              >
                <Plus className="w-4 h-4 text-[#D4A437]" />
                <span>Thêm điểm</span>
              </button>
            </div>

            {day.summary && <p className="text-xs text-[#94A3B8]">{day.summary}</p>}

            {day.stops.length === 0 ? (
              <p className="text-sm text-[#94A3B8] py-2">Chưa có lịch trình chi tiết cho ngày này.</p>
            ) : (
              <ul className="divide-y divide-[#24324A]">
                {day.stops.map((stop) => {
                  const linkedPlace = stop.placeId ? placeMap.get(stop.placeId) : undefined;
                  return (
                    <li key={stop.id} className="py-3 flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggle(day, stop)}
                        aria-label="Đánh dấu xong"
                        className="min-w-[44px] min-h-[44px] -ml-2 -mt-1.5 flex items-center justify-center shrink-0"
                      >
                        {stop.done ? (
                          <CheckCircle2 className="w-5 h-5 text-[#2BA68A]" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#D4A437]" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-[#94A3B8] tabular-nums">
                          <span className="font-semibold text-[#D4A437]">{stop.time}</span>
                          {stop.hours ? ` · ${stop.hours}` : ''}
                          {stop.priceNote ? ` · ${stop.priceNote}` : ''}
                        </p>
                        <p
                          className={`text-sm font-semibold mt-0.5 ${
                            stop.done ? 'line-through text-[#94A3B8]' : 'text-[#F8FAFC]'
                          }`}
                        >
                          {stop.title}
                        </p>
                        {stop.note && <p className="text-xs text-[#94A3B8] mt-0.5">{stop.note}</p>}
                      </div>

                      <div className="flex items-center shrink-0">
                        {linkedPlace && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenAddressCard({
                                name: linkedPlace.name,
                                nameZh: linkedPlace.nameZh,
                                address: linkedPlace.address,
                                addressZh: linkedPlace.addressZh,
                                hours: stop.hours || linkedPlace.hours,
                                priceNote: stop.priceNote || linkedPlace.priceNote,
                              })
                            }
                            aria-label="Mở thẻ địa chỉ"
                            className="min-w-[44px] min-h-[44px] rounded-lg text-[#D4A437] hover:bg-[#1C2B45] flex items-center justify-center transition"
                          >
                            <MapPin className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(day, stop)}
                          aria-label="Sửa điểm"
                          className="min-w-[44px] min-h-[44px] rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1C2B45] flex items-center justify-center transition"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(day, stop)}
                          aria-label="Xóa điểm"
                          className="min-w-[44px] min-h-[44px] rounded-lg text-[#94A3B8] hover:text-[#F87171] hover:bg-[#1C2B45] flex items-center justify-center transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </ThaiKanokCard>
        );
      })}

      {/* Add/Edit Stop Modal */}
      {editingDay && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <ThaiKanokCard className="w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
                {editingStop
                  ? `Sửa điểm · Ngày ${editingDay.dayNumber}`
                  : `Thêm điểm · Ngày ${editingDay.dayNumber}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                aria-label="Đóng"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1C2B45] text-[#F8FAFC] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStop} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="stop-time" className="block text-xs text-[#94A3B8] mb-1">
                    Giờ dự kiến
                  </label>
                  <input
                    id="stop-time"
                    type="text"
                    maxLength={20}
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    placeholder="09:00"
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                  />
                </div>
                <div className="col-span-2">
                  <label htmlFor="stop-place" className="block text-xs text-[#94A3B8] mb-1">
                    Liên kết địa điểm (tùy chọn)
                  </label>
                  <select
                    id="stop-place"
                    value={placeId}
                    onChange={(e) => handleSelectPlace(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                  >
                    <option value="">-- Tự nhập --</option>
                    {places.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="stop-title" className="block text-xs text-[#94A3B8] mb-1">
                  Tên hoạt động / điểm đến *
                </label>
                <input
                  id="stop-title"
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Tham quan Grand Palace"
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="stop-hours" className="block text-xs text-[#94A3B8] mb-1">
                    Giờ mở cửa
                  </label>
                  <input
                    id="stop-hours"
                    type="text"
                    maxLength={100}
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="07:00–22:00"
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                  />
                </div>
                <div>
                  <label htmlFor="stop-price" className="block text-xs text-[#94A3B8] mb-1">
                    Chi phí dự kiến
                  </label>
                  <input
                    id="stop-price"
                    type="text"
                    maxLength={100}
                    value={priceNote}
                    onChange={(e) => setPriceNote(e.target.value)}
                    placeholder="500 THB"
                    className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="stop-note" className="block text-xs text-[#94A3B8] mb-1">
                  Ghi chú
                </label>
                <input
                  id="stop-note"
                  type="text"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Lưu ý đường đi, đặt bàn..."
                  className="w-full min-h-[44px] rounded-xl bg-[#162238] border border-[#24324A] px-3 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#D4A437]"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] font-semibold text-sm transition"
              >
                {editingStop ? 'Lưu thay đổi' : 'Thêm vào lịch trình'}
              </button>
            </form>
          </ThaiKanokCard>
        </div>
      )}
    </div>
  );
};
