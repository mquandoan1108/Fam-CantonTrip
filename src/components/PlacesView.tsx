import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Edit3,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { PLACE_CATEGORY_LABELS, type Place, type PlaceCategory } from '../types/trip';
import type { AddressCardData } from './AddressCardModal';
import { LingnanCard } from './LingnanMotifs';

interface PlacesViewProps {
  places: Place[];
  onAddPlace: (data: Omit<Place, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>) => void;
  onUpdatePlace: (
    place: Place,
    patch: Partial<Omit<Place, 'id' | 'createdBy' | 'updatedBy' | 'updatedAt'>>,
    action?: 'update' | 'toggle'
  ) => void;
  onDeletePlace: (place: Place) => void;
  onOpenAddressCard: (data: AddressCardData) => void;
}

export const PlacesView: React.FC<PlacesViewProps> = ({
  places,
  onAddPlace,
  onUpdatePlace,
  onDeletePlace,
  onOpenAddressCard,
}) => {
  const [filter, setFilter] = useState<'all' | PlaceCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Place | null>(null);

  const [name, setName] = useState('');
  const [nameZh, setNameZh] = useState('');
  const [address, setAddress] = useState('');
  const [addressZh, setAddressZh] = useState('');
  const [category, setCategory] = useState<PlaceCategory>('eat');
  const [priceNote, setPriceNote] = useState('');
  const [hours, setHours] = useState('');
  const [rating, setRating] = useState('');
  const [source, setSource] = useState('');
  const [verified, setVerified] = useState(true);

  const filteredPlaces = useMemo(() => {
    if (filter === 'all') return places;
    return places.filter((p) => p.category === filter);
  }, [filter, places]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setNameZh('');
    setAddress('');
    setAddressZh('');
    setCategory(filter === 'all' ? 'eat' : filter);
    setPriceNote('');
    setHours('');
    setRating('');
    setSource('Tự thêm');
    setVerified(false);
    setModalOpen(true);
  };

  const openEdit = (p: Place) => {
    setEditing(p);
    setName(p.name);
    setNameZh(p.nameZh);
    setAddress(p.address);
    setAddressZh(p.addressZh);
    setCategory(p.category);
    setPriceNote(p.priceNote);
    setHours(p.hours);
    setRating(p.rating);
    setSource(p.source);
    setVerified(p.verified);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      nameZh: nameZh.trim(),
      address: address.trim(),
      addressZh: addressZh.trim(),
      category,
      priceNote: priceNote.trim(),
      hours: hours.trim(),
      rating: rating.trim() || (verified ? 'Đã xác minh' : 'Chưa xác minh'),
      source: source.trim() || 'Ghi chú cá nhân',
      verified,
      done: editing ? editing.done : false,
    };
    if (editing) {
      onUpdatePlace(editing, payload, 'update');
    } else {
      onAddPlace(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <LingnanCard className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-display text-xl font-bold text-[#1C1917]">
              Địa điểm Quảng Châu
            </h2>
            <p className="text-xs text-[#6B6560]">
              Mục đánh dấu &ldquo;Chưa xác minh&rdquo; cần kiểm tra lại giờ mở cửa hoặc giá trước khi đi
            </p>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="min-h-[44px] px-4 rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm địa điểm</span>
          </button>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="flex gap-1.5 p-1 rounded-xl bg-[#F3EFE6] border border-[#E7E2D8] overflow-x-auto">
          {(
            [
              ['all', 'Tất cả'],
              ['eat', 'Ăn uống'],
              ['sight', 'Tham quan'],
              ['hotel', 'Khách sạn'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[44px] flex-1 px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                filter === key
                  ? 'bg-[#C8102E] text-white shadow-xs'
                  : 'text-[#6B6560] hover:text-[#1C1917]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </LingnanCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPlaces.map((p) => (
          <LingnanCard key={p.id} className="p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => onUpdatePlace(p, { done: !p.done }, 'toggle')}
                  aria-label="Đánh dấu đã ghé"
                  className="min-w-[44px] min-h-[44px] -ml-2 -mt-1.5 flex items-center justify-center shrink-0"
                >
                  {p.done ? (
                    <CheckCircle2 className="w-5 h-5 text-[#15805B]" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#C8102E]" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B6560]">
                    <span>{PLACE_CATEGORY_LABELS[p.category]}</span>
                    {p.rating && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#15805B] font-medium">{p.rating}</span>
                      </>
                    )}
                    {!p.verified && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#B45309] font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Chưa xác minh
                        </span>
                      </>
                    )}
                  </div>

                  <h3
                    className={`text-base font-bold mt-0.5 ${
                      p.done ? 'line-through text-[#6B6560]' : 'text-[#1C1917]'
                    }`}
                  >
                    {p.name}{' '}
                    {p.nameZh && (
                      <span className="font-hanzi text-sm font-medium text-[#C8102E]">
                        {p.nameZh}
                      </span>
                    )}
                  </h3>
                </div>

                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    aria-label="Sửa địa điểm"
                    className="min-w-[44px] min-h-[44px] rounded-lg text-[#6B6560] hover:text-[#1C1917] flex items-center justify-center transition"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlace(p)}
                    aria-label="Xóa địa điểm"
                    className="min-w-[44px] min-h-[44px] rounded-lg text-[#6B6560] hover:text-[#C8102E] flex items-center justify-center transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="text-xs text-[#6B6560] space-y-1 pl-9">
                <p>
                  {p.address || 'Chưa có địa chỉ'}
                  {p.addressZh ? ` · ` : ''}
                  {p.addressZh && <span className="font-hanzi text-[#1C1917]">{p.addressZh}</span>}
                </p>
                <p>
                  Giờ: {p.hours || 'Chưa rõ'} · Giá: {p.priceNote || 'Chưa rõ'}
                </p>
                {p.source && <p className="text-[#857E77]">Nguồn: {p.source}</p>}
              </div>
            </div>

            <div className="pl-9">
              <button
                type="button"
                onClick={() =>
                  onOpenAddressCard({
                    name: p.name,
                    nameZh: p.nameZh,
                    address: p.address,
                    addressZh: p.addressZh,
                    hours: p.hours,
                    priceNote: p.priceNote,
                  })
                }
                className="min-h-[44px] w-full rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFE6] border border-[#E7E2D8] text-xs font-semibold text-[#C8102E] flex items-center justify-center gap-1.5 transition"
              >
                <MapPin className="w-4 h-4" />
                <span>Thẻ địa chỉ & Bản đồ</span>
              </button>
            </div>
          </LingnanCard>
        ))}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <LingnanCard className="w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
                {editing ? 'Cập nhật địa điểm' : 'Thêm địa điểm'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F3EFE6] text-[#1C1917] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="plc-cat" className="block text-xs text-[#6B6560] mb-1">
                    Phân loại
                  </label>
                  <select
                    id="plc-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PlaceCategory)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                  >
                    <option value="eat">Ăn uống</option>
                    <option value="sight">Tham quan</option>
                    <option value="hotel">Khách sạn</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <label className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={verified}
                      onChange={(e) => setVerified(e.target.checked)}
                      className="w-4 h-4 accent-[#15805B]"
                    />
                    <span>Đã xác minh thông tin</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="plc-name" className="block text-xs text-[#6B6560] mb-1">
                    Tên tiếng Việt / Anh *
                  </label>
                  <input
                    id="plc-name"
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
                <div>
                  <label htmlFor="plc-namezh" className="block text-xs text-[#6B6560] mb-1">
                    Tên chữ Hán
                  </label>
                  <input
                    id="plc-namezh"
                    type="text"
                    maxLength={120}
                    value={nameZh}
                    onChange={(e) => setNameZh(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm font-hanzi text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="plc-addr" className="block text-xs text-[#6B6560] mb-1">
                  Địa chỉ phiên âm / mô tả
                </label>
                <input
                  id="plc-addr"
                  type="text"
                  maxLength={200}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div>
                <label htmlFor="plc-addrzh" className="block text-xs text-[#6B6560] mb-1">
                  Địa chỉ chữ Hán (đưa tài xế)
                </label>
                <input
                  id="plc-addrzh"
                  type="text"
                  maxLength={200}
                  value={addressZh}
                  onChange={(e) => setAddressZh(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm font-hanzi text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="plc-hours" className="block text-xs text-[#6B6560] mb-1">
                    Giờ mở cửa
                  </label>
                  <input
                    id="plc-hours"
                    type="text"
                    maxLength={120}
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
                <div>
                  <label htmlFor="plc-price" className="block text-xs text-[#6B6560] mb-1">
                    Giá tham khảo
                  </label>
                  <input
                    id="plc-price"
                    type="text"
                    maxLength={120}
                    value={priceNote}
                    onChange={(e) => setPriceNote(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="plc-rating" className="block text-xs text-[#6B6560] mb-1">
                    Đánh giá / Ghi chú
                  </label>
                  <input
                    id="plc-rating"
                    type="text"
                    maxLength={40}
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
                <div>
                  <label htmlFor="plc-source" className="block text-xs text-[#6B6560] mb-1">
                    Nguồn
                  </label>
                  <input
                    id="plc-source"
                    type="text"
                    maxLength={120}
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#FAF8F5] border border-[#E7E2D8] px-3 text-sm text-[#1C1917] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#C8102E] hover:bg-[#A90D26] text-white font-semibold text-sm transition"
              >
                {editing ? 'Lưu địa điểm' : 'Thêm địa điểm'}
              </button>
            </form>
          </LingnanCard>
        </div>
      )}
    </div>
  );
};
