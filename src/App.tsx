import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  CalendarDays,
  CheckSquare,
  CloudCheck,
  CloudOff,
  Compass,
  History,
  Languages,
  LayoutDashboard,
  LayoutGrid,
  MapPin,
  MessageSquareQuote,
  Plane,
  Plus,
  RefreshCw,
  Settings,
  Ticket,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { ActivityLogView } from './components/ActivityLogView';
import { AddressCardModal, type AddressCardData } from './components/AddressCardModal';
import { AuthScreen } from './components/AuthScreen';
import { BookingsView } from './components/BookingsView';
import { ChecklistView } from './components/ChecklistView';
import { CommunicateView } from './components/CommunicateView';
import { ExpensesView } from './components/ExpensesView';
import { FlightLookupView } from './components/FlightLookupView';
import { FxRateView } from './components/FxRateView';
import { HotelLookupView } from './components/HotelLookupView';
import { ItineraryView } from './components/ItineraryView';
import { BangkokSkylineSvg, LotusBudIcon } from './components/BangkokMotifs';
import { OverviewView } from './components/OverviewView';
import { PhrasesView } from './components/PhrasesView';
import { PlacesView } from './components/PlacesView';
import { QuickExpenseModal } from './components/QuickExpenseModal';
import { SettingsView } from './components/SettingsView';
import { TicketPricesView } from './components/TicketPricesView';
import { TodayView } from './components/TodayView';
import { useTripData } from './hooks/useTripData';
import { formatDateVN, getTripDayNumber } from './lib/formatters';
import { DEFAULT_SETTINGS } from './lib/seedData';
import type { Expense, ModuleId } from './types/trip';

const PRIMARY_BOTTOM_TABS: Array<{
  id: 'overview' | 'today' | 'itinerary' | 'expenses';
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'today', label: 'Hôm nay', icon: Compass },
  { id: 'itinerary', label: 'Lịch trình', icon: CalendarDays },
  { id: 'expenses', label: 'Chi phí', icon: Wallet },
];

const MORE_MODULES: Array<{
  id: ModuleId;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'flights', label: 'Tra cứu vé', desc: 'SGN → BKK/DMK, lịch sử giá', icon: Plane },
  { id: 'ticket_prices', label: 'Giá vé', desc: 'Theo dõi giá SGN ↔ BKK', icon: TrendingUp },
  { id: 'hotels', label: 'Tra cứu KS', desc: 'Eleven Hotel & shortlist', icon: Building2 },
  { id: 'bookings', label: 'Đặt chỗ', desc: 'Vé bay, KS, TDAC/phí', icon: Ticket },
  { id: 'places', label: 'Địa điểm', desc: 'Chùa, chợ, ăn uống', icon: MapPin },
  { id: 'checklist', label: 'Checklist', desc: 'Visa, TDAC, eSIM, chống nắng', icon: CheckSquare },
  { id: 'fx', label: 'Tỷ giá', desc: 'THB → VND realtime', icon: ArrowLeftRight },
  { id: 'communicate', label: 'Giao tiếp', desc: 'Sổ câu tiếng Thái & dịch', icon: Languages },
  { id: 'phrases', label: 'Cụm từ', desc: '20 câu tiếng Thái cơ bản', icon: MessageSquareQuote },
  { id: 'log', label: 'Nhật ký', desc: 'Ai sửa gì, lúc nào', icon: History },
  { id: 'settings', label: 'Cài đặt', desc: 'Ngày bay & dữ liệu Bangkok', icon: Settings },
];

const ALL_MODULES_DESKTOP: Array<{
  id: ModuleId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  ...PRIMARY_BOTTOM_TABS,
  ...MORE_MODULES.map(({ id, label, icon }) => ({ id, label, icon })),
];

export default function App() {
  const {
    user,
    actor,
    authReady,
    authError,
    isOnline,
    syncStatus,
    loadingData,
    writeError,
    lookupRulesBlocked,
    phrasesRulesBlocked,
    needsBangkokMigration,
    migratingBangkok,
    migrateToBangkok,
    fxAutoSync,
    fxFetchState,
    fxSource,
    fxLastCheckedAt,
    setFxAutoSync,
    syncRealtimeFxNow,
    settings,
    budgetLines,
    expenses,
    itineraryDays,
    bookings,
    places,
    checklist,
    notes,
    activityLog,
    flightQuotes,
    hotelQuotes,
    customPhrases,
    login,
    loginWithGoogle,
    logout,
    updateSettings,
    updateAzureTranslationSettings,
    updateBudgetLine,
    addExpense,
    updateExpense,
    deleteExpense,
    updateItineraryStops,
    addBooking,
    updateBooking,
    deleteBooking,
    addPlace,
    updatePlace,
    deletePlace,
    addChecklistItem,
    toggleChecklistItem,
    deleteChecklistItem,
    addNote,
    deleteNote,
    addFlightQuote,
    updateFlightQuote,
    pinFlightQuote,
    deleteFlightQuote,
    confirmFlightQuote,
    addHotelQuote,
    updateHotelQuote,
    deleteHotelQuote,
    confirmHotelQuote,
    addCustomPhrase,
    deleteCustomPhrase,
  } = useTripData();

  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const autoRoutedRef = useRef(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [addressCardPlace, setAddressCardPlace] = useState<AddressCardData | null>(null);
  const [communicateSheetOpen, setCommunicateSheetOpen] = useState(false);
  const [translateProvidersVersion, setTranslateProvidersVersion] = useState(0);

  // Auto-open "Hôm nay" when current date is within trip dates, else "Tổng quan"
  useEffect(() => {
    if (!settings || autoRoutedRef.current) return;
    autoRoutedRef.current = true;
    const dayNum = getTripDayNumber(settings.startDate);
    if (dayNum !== null) {
      setActiveModule('today');
    } else {
      setActiveModule('overview');
    }
  }, [settings]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC] flex flex-col items-center justify-center gap-3 p-4">
        <LotusBudIcon className="w-10 h-10" />
        <p className="text-sm text-[#94A3B8]">Đang khởi động Bangkok Trip...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onLogin={login}
        onGoogleLogin={loginWithGoogle}
        externalError={authError}
      />
    );
  }

  const effectiveSettings = settings ?? {
    ...DEFAULT_SETTINGS,
    createdBy: actor,
    updatedBy: actor,
    updatedAt: Date.now(),
  };

  const azureTranslationConfig = {
    enabled: Boolean(effectiveSettings.azureEnabled),
    key: effectiveSettings.azureKey || '',
    region: effectiveSettings.azureRegion || '',
  };

  const isInMoreMenu = MORE_MODULES.some((m) => m.id === activeModule);

  const syncLabel =
    syncStatus === 'offline'
      ? 'Đang offline'
      : syncStatus === 'syncing'
        ? 'Đang đồng bộ'
        : 'Đã đồng bộ';

  const handleSelectModule = (id: ModuleId) => {
    setActiveModule(id);
    setMoreOpen(false);
  };

  const handleOpenQuickExpense = () => {
    setEditingExpense(null);
    setQuickExpenseOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC] pb-20 lg:pb-8">
      {/* Compact Sticky Top Bar (48px) with glowing Wat Arun + MahaNakhon silhouette on right */}
      <header className="sticky top-0 z-30 h-12 bg-[#0B1220]/95 backdrop-blur-md border-b border-[#24324A] overflow-hidden">
        <div
          className="pointer-events-none select-none absolute inset-y-0 right-0 flex items-end opacity-75 sm:opacity-90"
          aria-hidden="true"
        >
          <BangkokSkylineSvg className="h-12 w-auto" />
        </div>
        <div className="relative z-10 max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleSelectModule('overview')}
            className="flex items-center gap-2.5 min-h-[44px] whitespace-nowrap shrink-0 text-left"
          >
            <LotusBudIcon className="w-6 h-6 shrink-0" />
            <span className="font-serif-display text-base sm:text-lg font-bold tracking-tight text-[#F8FAFC]">
              Bangkok Trip
            </span>
          </button>

          <div className="flex items-center gap-3 shrink-0">
            {/* Compact Sync Status Indicator */}
            <div
              className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"
              style={{
                color:
                  syncStatus === 'offline'
                    ? '#F87171'
                    : syncStatus === 'syncing'
                      ? '#FBBF24'
                      : '#2BA68A',
              }}
            >
              {syncStatus === 'offline' ? (
                <CloudOff className="w-3.5 h-3.5 shrink-0" />
              ) : syncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />
              ) : (
                <CloudCheck className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{syncLabel}</span>
            </div>

            <button
              type="button"
              onClick={handleOpenQuickExpense}
              className="hidden sm:flex min-h-[36px] px-3 rounded-lg bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-xs font-semibold items-center gap-1.5 whitespace-nowrap transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm nhanh</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Layout */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 lg:pt-6 flex flex-col lg:flex-row gap-6">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:flex flex-col w-56 shrink-0 gap-3">
          <div className="rounded-2xl bg-[#111B2E] border border-[#24324A] p-4 flex items-center gap-3">
            <LotusBudIcon className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-[#D4A437] font-medium">Bangkok Trip</p>
              <p className="text-sm font-semibold text-[#F8FAFC] truncate">
                {actor === 'quan' ? 'Quân' : 'Vy'}
              </p>
            </div>
          </div>

          <nav aria-label="Điều hướng chính" className="rounded-2xl bg-[#111B2E] border border-[#24324A] p-2 space-y-1">
            {ALL_MODULES_DESKTOP.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectModule(item.id)}
                  className={`w-full min-h-[44px] px-3 rounded-xl text-sm font-medium flex items-center gap-3 transition whitespace-nowrap ${
                    active
                      ? 'bg-[#D4A437] text-[#0B1220] font-semibold'
                      : 'text-[#CBD5E1] hover:bg-[#162238] hover:text-[#F8FAFC]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Module Content */}
        <main className="flex-1 min-w-0 space-y-4">
          {writeError && (
            <div
              role="alert"
              className="rounded-xl bg-[#C8102E]/15 border border-[#C8102E]/40 px-4 py-3 text-xs text-[#FCA5A5]"
            >
              Không thể lưu thay đổi lên máy chủ: {writeError}
            </div>
          )}

          {loadingData && !settings ? (
            <div className="rounded-2xl bg-[#111B2E] border border-[#24324A] p-8 text-center text-sm text-[#94A3B8]">
              Đang tải dữ liệu chuyến đi từ bộ nhớ đệm...
            </div>
          ) : (
            <>
              {activeModule === 'overview' && (
                <OverviewView
                  settings={effectiveSettings}
                  budgetLines={budgetLines}
                  expenses={expenses}
                  checklist={checklist}
                  itineraryDays={itineraryDays}
                  notes={notes}
                  onQuickExpense={handleOpenQuickExpense}
                  onToggleChecklist={toggleChecklistItem}
                  onAddNote={addNote}
                  onDeleteNote={deleteNote}
                  onNavigate={handleSelectModule}
                  needsBangkokMigration={needsBangkokMigration}
                  migratingBangkok={migratingBangkok}
                  onMigrateToBangkok={migrateToBangkok}
                />
              )}

              {activeModule === 'today' && (
                <TodayView
                  settings={effectiveSettings}
                  itineraryDays={itineraryDays}
                  places={places}
                  onToggleStop={(day, stopId) => {
                    const target = day.stops.find((s) => s.id === stopId);
                    if (!target) return;
                    const nextDone = !target.done;
                    const nextStops = day.stops.map((s) =>
                      s.id === stopId ? { ...s, done: nextDone } : s
                    );
                    updateItineraryStops(
                      day,
                      nextStops,
                      `${nextDone ? 'Hoàn thành' : 'Mở lại'} "${target.title}" (Ngày ${day.dayNumber})`,
                      'toggle'
                    );
                  }}
                  onOpenAddressCard={setAddressCardPlace}
                />
              )}

              {activeModule === 'itinerary' && (
                <ItineraryView
                  settings={effectiveSettings}
                  itineraryDays={itineraryDays}
                  places={places}
                  onUpdateDayStops={updateItineraryStops}
                  onOpenAddressCard={setAddressCardPlace}
                />
              )}

              {activeModule === 'expenses' && (
                <ExpensesView
                  budgetLines={budgetLines}
                  expenses={expenses}
                  onOpenQuickAdd={handleOpenQuickExpense}
                  onEditExpense={(exp) => {
                    setEditingExpense(exp);
                    setQuickExpenseOpen(true);
                  }}
                  onDeleteExpense={deleteExpense}
                  onUpdateBudgetLine={(line, val) => updateBudgetLine(line, val)}
                />
              )}

              {activeModule === 'flights' && (
                <FlightLookupView
                  settings={effectiveSettings}
                  budgetLines={budgetLines}
                  flightQuotes={flightQuotes}
                  isOnline={isOnline}
                  rulesBlocked={lookupRulesBlocked}
                  onUpdateStartDate={(newStart) =>
                    updateSettings(
                      { startDate: newStart },
                      `Cập nhật ngày khởi hành (${formatDateVN(newStart)})`
                    )
                  }
                  onAddQuote={addFlightQuote}
                  onUpdateQuote={updateFlightQuote}
                  onPinQuote={pinFlightQuote}
                  onDeleteQuote={deleteFlightQuote}
                  onConfirmQuote={confirmFlightQuote}
                  onNavigate={handleSelectModule}
                />
              )}

              {activeModule === 'hotels' && (
                <HotelLookupView
                  settings={effectiveSettings}
                  budgetLines={budgetLines}
                  hotelQuotes={hotelQuotes}
                  isOnline={isOnline}
                  rulesBlocked={lookupRulesBlocked}
                  onUpdateStartDate={(newStart) =>
                    updateSettings(
                      { startDate: newStart },
                      `Cập nhật ngày khởi hành (${formatDateVN(newStart)})`
                    )
                  }
                  onAddHotel={addHotelQuote}
                  onUpdateHotel={updateHotelQuote}
                  onDeleteHotel={deleteHotelQuote}
                  onConfirmHotel={confirmHotelQuote}
                  onNavigate={handleSelectModule}
                />
              )}

              {activeModule === 'ticket_prices' && <TicketPricesView />}

              {activeModule === 'bookings' && (
                <BookingsView
                  bookings={bookings}
                  onAddBooking={addBooking}
                  onUpdateBooking={updateBooking}
                  onDeleteBooking={deleteBooking}
                />
              )}

              {activeModule === 'places' && (
                <PlacesView
                  places={places}
                  onAddPlace={addPlace}
                  onUpdatePlace={updatePlace}
                  onDeletePlace={deletePlace}
                  onOpenAddressCard={setAddressCardPlace}
                />
              )}

              {activeModule === 'checklist' && (
                <ChecklistView
                  items={checklist}
                  onToggle={toggleChecklistItem}
                  onAdd={(title, category) => addChecklistItem(title, category, 'both')}
                  onDelete={deleteChecklistItem}
                />
              )}

              {activeModule === 'fx' && (
                <FxRateView
                  settings={effectiveSettings}
                  fxAutoSync={fxAutoSync}
                  fxFetchState={fxFetchState}
                  fxSource={fxSource}
                  fxLastCheckedAt={fxLastCheckedAt}
                  onToggleAutoSync={setFxAutoSync}
                  onSyncNow={() => syncRealtimeFxNow(true)}
                  onUpdateRate={(rate) =>
                    updateSettings(
                      { fxThbVnd: rate, fxUpdatedAt: Date.now() },
                      `Cập nhật tỷ giá thủ công 1 THB = ${rate.toLocaleString('vi-VN')} ₫`
                    )
                  }
                />
              )}

              {activeModule === 'communicate' && (
                <CommunicateView
                  mode="page"
                  isOnline={isOnline}
                  customPhrases={customPhrases}
                  phrasesRulesBlocked={phrasesRulesBlocked}
                  azureConfig={azureTranslationConfig}
                  onAddCustomPhrase={addCustomPhrase}
                  onDeleteCustomPhrase={deleteCustomPhrase}
                  onNavigate={handleSelectModule}
                  translateProvidersVersion={translateProvidersVersion}
                />
              )}

              {activeModule === 'phrases' && <PhrasesView />}

              {activeModule === 'log' && <ActivityLogView logs={activityLog} />}

              {activeModule === 'settings' && (
                <SettingsView
                  settings={effectiveSettings}
                  actor={actor}
                  userEmail={user.email ?? ''}
                  onUpdateSettings={updateSettings}
                  onSaveAzureSettings={updateAzureTranslationSettings}
                  onTranslateProvidersChanged={() => setTranslateProvidersVersion((v) => v + 1)}
                  onLogout={logout}
                  migratingBangkok={migratingBangkok}
                  onMigrateToBangkok={migrateToBangkok}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Fixed 5-Tab Bottom Bar (60px height) */}
      <nav
        aria-label="Thanh điều hướng di động"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#111B2E]/95 backdrop-blur-md border-t border-[#24324A] pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px] items-center">
          {PRIMARY_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeModule === tab.id && !moreOpen;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectModule(tab.id)}
                className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition ${
                  active ? 'text-[#D4A437]' : 'text-[#94A3B8]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition ${
              moreOpen || isInMoreMenu ? 'text-[#D4A437]' : 'text-[#94A3B8]'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">Thêm</span>
          </button>
        </div>
      </nav>

      {/* "Thêm" Bottom Sheet Drawer for Remaining Modules */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Menu mở rộng"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-[#111B2E] border-t border-[#24324A] p-5 pb-8 space-y-4 max-h-[82vh] overflow-y-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#24324A] rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-lg font-bold text-[#F8FAFC]">
                Chức năng khác
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Đóng menu"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#162238] text-[#F8FAFC] flex items-center justify-center border border-[#24324A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {MORE_MODULES.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectModule(item.id)}
                    className={`min-h-[60px] rounded-2xl p-3 text-left border transition flex items-start gap-2.5 ${
                      active
                        ? 'bg-[#D4A437]/15 border-[#D4A437] text-[#F8FAFC]'
                        : 'bg-[#162238] border-[#24324A] text-[#F8FAFC] hover:border-[#D4A437]/60'
                    }`}
                  >
                    <Icon className="w-5 h-5 text-[#D4A437] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.label}</p>
                      <p className="text-[11px] text-[#94A3B8] truncate">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                handleOpenQuickExpense();
              }}
              className="w-full min-h-[48px] rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-sm font-semibold flex items-center justify-center gap-2 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm nhanh chi phí</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick Expense Modal */}
      {quickExpenseOpen && (
        <QuickExpenseModal
          open={quickExpenseOpen}
          onClose={() => {
            setQuickExpenseOpen(false);
            setEditingExpense(null);
          }}
          fxThbVnd={effectiveSettings.fxThbVnd}
          defaultPaidBy={actor}
          editingExpense={editingExpense}
          onSave={(payload) => {
            if (editingExpense) {
              updateExpense(editingExpense, payload);
            } else {
              addExpense(payload);
            }
          }}
        />
      )}

      {/* Address Card Modal */}
      <AddressCardModal
        place={addressCardPlace}
        onClose={() => setAddressCardPlace(null)}
      />

      {/* Global Floating "Dịch" Button (accessible from EVERY screen, clear of mobile bottom nav & expense buttons) */}
      <button
        type="button"
        onClick={() => setCommunicateSheetOpen(true)}
        aria-label="Mở sổ cụm từ và công cụ dịch"
        className="fixed right-4 bottom-[74px] lg:bottom-6 z-30 min-h-[48px] px-4 rounded-full bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] shadow-lg border border-[#E5BC5E]/40 flex items-center gap-2 text-sm font-semibold transition"
      >
        <Languages className="w-4 h-4 shrink-0" />
        <span>Dịch</span>
      </button>

      {/* Global Communicate Bottom Sheet */}
      {communicateSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Giao tiếp tiếng Thái"
          onClick={() => setCommunicateSheetOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-t-3xl bg-[#0B1220] border-t border-[#24324A] p-4 sm:p-5 pb-8 max-h-[88vh] overflow-y-auto shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#24324A] rounded-full mx-auto" />
            <CommunicateView
              mode="sheet"
              isOnline={isOnline}
              customPhrases={customPhrases}
              phrasesRulesBlocked={phrasesRulesBlocked}
              azureConfig={azureTranslationConfig}
              onAddCustomPhrase={addCustomPhrase}
              onDeleteCustomPhrase={deleteCustomPhrase}
              onCloseSheet={() => setCommunicateSheetOpen(false)}
              onNavigate={handleSelectModule}
              translateProvidersVersion={translateProvidersVersion}
            />
          </div>
        </div>
      )}
    </div>
  );
}
