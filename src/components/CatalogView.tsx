import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Flame,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Sparkles,
  Star,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { GENERATED_ASSETS } from '../data/starterApps';
import {
  APP_CATEGORIES,
  type AccentTone,
  type AppCard,
  type AppCategory,
  type AppReview,
  type PricingFilter,
} from '../types/app';
import {
  computeReviewStats,
  formatNumberId,
  getTimeGreetingId,
  hasUnlockedAppAccess,
  type SortOrder,
} from '../utils/analytics';
import { AppArtwork } from './AppArtwork';

interface CatalogViewProps {
  mode: 'catalog' | 'popular';
  visitorName: string;
  apps: AppCard[];
  reviews: AppReview[];
  unlockedAppIds: readonly string[];
  isAdminAuthorized: boolean;
  allPublishedCount: number;
  totalLiveOpens: number;
  loading: boolean;
  searchQuery: string;
  selectedCategory: AppCategory | 'Semua';
  pricingFilter: PricingFilter;
  sortBy: SortOrder;
  onSearchChange: (value: string) => void;
  onCategoryChange: (cat: AppCategory | 'Semua') => void;
  onPricingFilterChange: (filter: PricingFilter) => void;
  onSortChange: (sort: SortOrder) => void;
  onSelectApp: (app: AppCard) => void;
  onOpenMobileMenu: () => void;
  onOpenWelcome: () => void;
}

const CARD_TONE_CLASS: Record<AccentTone, string> = {
  teal: 'clay-card-teal',
  slate: 'clay-card-slate',
  ice: 'clay-card-ice',
  lavender: 'clay-card-lavender',
  mint: 'clay-card-mint',
  peach: 'clay-card-peach',
  amber: 'clay-card-amber',
  rose: 'clay-card-rose',
  sky: 'clay-card-sky',
  coral: 'clay-card-coral',
};

const PRICING_FILTER_OPTIONS: readonly { id: PricingFilter; label: string }[] = [
  { id: 'all', label: 'Semua Harga' },
  { id: 'free', label: 'Gratis' },
  { id: 'paid', label: 'Berbayar' },
] as const;

export function CatalogView({
  mode,
  visitorName,
  apps,
  reviews,
  unlockedAppIds,
  isAdminAuthorized,
  allPublishedCount,
  totalLiveOpens,
  loading,
  searchQuery,
  selectedCategory,
  pricingFilter,
  sortBy,
  onSearchChange,
  onCategoryChange,
  onPricingFilterChange,
  onSortChange,
  onSelectApp,
  onOpenMobileMenu,
  onOpenWelcome,
}: CatalogViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const reviewsByAppId = useMemo(() => {
    const map = new Map<string, AppReview[]>();
    for (const review of reviews) {
      const list = map.get(review.appId);
      if (list) {
        list.push(review);
      } else {
        map.set(review.appId, [review]);
      }
    }
    return map;
  }, [reviews]);

  const featuredTopApp = apps[0];
  const greeting = getTimeGreetingId();

  return (
    <div className="flex-1 min-w-0 flex flex-col gap-5">
      {/* Top Header Bar matching Image 1 */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="lg:hidden clay-panel w-10 h-10 rounded-2xl flex items-center justify-center text-[#1a3044] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight text-[#1a2e40] whitespace-nowrap">
            {mode === 'popular' ? 'Aplikasi Terpopuler' : 'Katalog Aplikasi'}
          </h1>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto sm:flex-1 sm:max-w-[440px] justify-end">
          <div className="clay-input flex-1 flex items-center gap-2.5 rounded-full px-4 py-2.5 focus-within:ring-2 focus-within:ring-[#3a7b8b]/50 transition-shadow">
            <Search className="w-4 h-4 text-[#425a6e] shrink-0" />
            <label htmlFor="catalog-search" className="sr-only">
              Cari aplikasi atau kategori
            </label>
            <input
              id="catalog-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari aplikasi, gratis, berbayar..."
              className="w-full bg-transparent text-sm font-medium text-[#162838] placeholder:text-[#4c6478] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian"
                className="text-[#425a6e] hover:text-[#162838] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenWelcome}
            aria-label="Keluar"
            title="Keluar ke layar sambutan"
            className="clay-btn-teal h-10 px-4 rounded-full inline-flex items-center justify-center gap-2 shrink-0 text-sm font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#3a7b8b]"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      {/* Dark Slate Tactile Hero Banner matching Image 1 */}
      <section className="clay-hero rounded-[26px] px-6 py-5 sm:px-7 sm:py-6 text-white relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-center gap-5">
            {!heroImgFailed && (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-[22px] overflow-hidden shrink-0 shadow-[0_12px_24px_rgba(8,16,24,0.45),inset_0_1px_1px_rgba(255,255,255,0.22)] hidden xs:block sm:block">
                <img
                  src={GENERATED_ASSETS.heroExplorer}
                  alt="Ilustrasi 3D katalog aplikasi"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div>
              <h2 className="font-display text-[22px] sm:text-[26px] font-bold tracking-tight text-white text-balance leading-tight">
                {greeting}, {visitorName}!
              </h2>
              <p className="mt-1.5 text-sm text-[#bed1df] max-w-[50ch] leading-relaxed">
                Aplikasi <strong className="text-white">Gratis</strong> dapat langsung diakses sepuasnya, sedangkan aplikasi <strong className="text-white">Berbayar</strong> terbuka setelah konfirmasi pembayaran disetujui Admin.
              </p>
              <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9cb8cb] font-mono-num">
                <span className="whitespace-nowrap">
                  {formatNumberId(allPublishedCount)} aplikasi aktif
                </span>
                <span aria-hidden="true" className="hidden sm:inline">
                  ·
                </span>
                <span className="whitespace-nowrap">
                  {formatNumberId(totalLiveOpens)} total dibuka real-time
                </span>
              </div>
            </div>
          </div>

          {featuredTopApp && (
            <button
              type="button"
              onClick={() => onSelectApp(featuredTopApp)}
              className="clay-btn-teal shrink-0 px-5 py-3 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Flame className="w-4 h-4" />
              <span>Lihat Terpopuler</span>
            </button>
          )}
        </div>
      </section>

      {/* Category Filter Bar, Pricing Filter & Sort Controls */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter kategori aplikasi"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 pr-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {(['Semua', ...APP_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onCategoryChange(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d5d6e] ${
                    active
                      ? 'bg-[#24384e] text-white shadow-[0_6px_14px_-4px_rgba(20,36,52,0.45)]'
                      : 'bg-[#b5c7d3]/80 text-[#23384b] hover:bg-[#c2d3de]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Filter jenis akses aplikasi"
              className="inline-flex items-center bg-[#b5c7d3]/75 rounded-xl p-1 gap-1"
            >
              {PRICING_FILTER_OPTIONS.map((opt) => {
                const active = pricingFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onPricingFilterChange(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[#24384e] text-white shadow-sm'
                        : 'text-[#243a4d] hover:text-[#122434]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="sort-apps"
                className="text-xs font-semibold text-[#2d4458] whitespace-nowrap"
              >
                Urutkan:
              </label>
              <select
                id="sort-apps"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SortOrder)}
                className="clay-input rounded-xl px-3 py-1.5 text-xs font-semibold text-[#1a2e40] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b] cursor-pointer"
              >
                <option value="popular">Paling Banyak Dibuka</option>
                <option value="newest">Terbaru</option>
                <option value="name">Nama (A-Z)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Play Store App Cards Grid */}
      {loading ? (
        <div
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
          aria-label="Memuat katalog aplikasi"
        >
          {[1, 2, 3, 4, 5, 6].map((slot) => (
            <div
              key={slot}
              className="clay-panel rounded-[24px] p-5 h-[228px] animate-pulse flex flex-col justify-between"
            >
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#8ea4b3]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-[#8ea4b3]" />
                  <div className="h-3 w-1/2 rounded bg-[#98aebc]" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-3 w-full rounded bg-[#95abb9]" />
                <div className="h-3 w-5/6 rounded bg-[#95abb9]" />
              </div>
              <div className="h-8 w-full rounded-xl bg-[#8fa5b4]" />
            </div>
          ))}
        </div>
      ) : apps.length === 0 ? (
        <div className="clay-panel rounded-[26px] p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#24384e] text-[#c7dce7] flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-7 h-7" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#182c3e]">
            Aplikasi tidak ditemukan
          </h2>
          <p className="mt-1.5 text-sm text-[#395064] max-w-md mx-auto">
            Tidak ada kartu aplikasi yang cocok dengan kata kunci, kategori, atau jenis harga yang dipilih.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onCategoryChange('Semua');
              onPricingFilterChange('all');
            }}
            className="clay-btn-teal mt-5 px-5 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
          >
            Tampilkan Semua Aplikasi
          </button>
        </div>
      ) : (
        <div
          data-testid="app-cards-grid"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
        >
          {apps.map((app) => {
            const toneClass = CARD_TONE_CLASS[app.accentTone] ?? 'clay-card-slate';
            const isDarkerTone = app.accentTone === 'lavender';
            const isPaid = app.pricingType === 'paid';
            const isUnlocked = hasUnlockedAppAccess(
              app,
              unlockedAppIds,
              isAdminAuthorized
            );
            const reviewStats = computeReviewStats(
              reviewsByAppId.get(app.id) ?? [],
              app.rating
            );

            return (
              <button
                key={app.id}
                type="button"
                onClick={() => onSelectApp(app)}
                aria-label={`Lihat detail aplikasi ${app.name}, ${
                  isPaid ? `Berbayar ${app.priceLabel}` : 'Gratis'
                }, dibuka ${app.openCount} kali oleh ${app.uniqueVisitors} pengguna`}
                className={`${toneClass} group text-left rounded-[24px] p-5 flex flex-col justify-between gap-4 transition-transform duration-150 hover:-translate-y-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1c3347]`}
              >
                <div>
                  {/* Top Access Tier Strip: Free / Gratis vs Paid / Berbayar */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {isPaid ? (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide ${
                          isUnlocked
                            ? 'bg-[#1c5c4b] text-[#e5faf3]'
                            : 'bg-[#24384e] text-[#f7dca1]'
                        }`}
                      >
                        {isUnlocked ? (
                          <Unlock className="w-3 h-3 shrink-0" />
                        ) : (
                          <Lock className="w-3 h-3 shrink-0" />
                        )}
                        <span>
                          {isUnlocked
                            ? `Berbayar · Terbuka`
                            : `Berbayar (Paid)`}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide bg-[#185a4a]/16 text-[#114237]">
                        <Unlock className="w-3 h-3 shrink-0" />
                        <span>Gratis (Free)</span>
                      </span>
                    )}

                    <span
                      className={`text-xs font-bold font-mono-num whitespace-nowrap ${
                        isPaid
                          ? isDarkerTone
                            ? 'text-[#151936]'
                            : 'text-[#192f42]'
                          : isDarkerTone
                          ? 'text-[#24294a]'
                          : 'text-[#234d44]'
                      }`}
                    >
                      {isPaid ? app.priceLabel : 'Akses Sepuasnya'}
                    </span>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <AppArtwork
                      name={app.name}
                      iconPreset={app.iconPreset}
                      customIconUrl={app.customIconUrl}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <h3
                        className={`font-display text-[18px] font-bold leading-snug truncate ${
                          isDarkerTone ? 'text-[#12162b]' : 'text-[#142534]'
                        }`}
                      >
                        {app.name}
                      </h3>
                      <div
                        className={`mt-1 flex items-center gap-1.5 text-xs font-medium truncate ${
                          isDarkerTone ? 'text-[#272b4d]' : 'text-[#314a5e]'
                        }`}
                      >
                        <span>{app.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{app.developer}</span>
                      </div>
                      <div
                        className={`mt-1 inline-flex items-center gap-1.5 text-xs font-semibold font-mono-num flex-wrap ${
                          isDarkerTone ? 'text-[#1c2040]' : 'text-[#224457]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Star
                            className={`w-3.5 h-3.5 ${
                              reviewStats.hasUserReviews
                                ? 'fill-current text-[#d49617]'
                                : 'text-[#738a9c]'
                            }`}
                          />
                          <span>{reviewStats.averageRating.toFixed(1)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 opacity-85">
                          <MessageSquare className="w-3 h-3" />
                          <span>
                            {reviewStats.hasUserReviews
                              ? `${formatNumberId(reviewStats.totalReviews)} ulasan`
                              : '0 ulasan'}
                          </span>
                        </span>
                        <span aria-hidden="true" className="opacity-60">
                          ·
                        </span>
                        <span>v{app.version}</span>
                      </div>
                    </div>
                  </div>

                  <p
                    className={`mt-3.5 text-[13.5px] leading-relaxed line-clamp-2 ${
                      isDarkerTone ? 'text-[#1b1f3b]' : 'text-[#24394b]'
                    }`}
                  >
                    {app.shortDescription}
                  </p>
                </div>

                {/* Real-time Usage Stats Footer (Directly visible on every card!) */}
                <div className="pt-3 border-t border-[#1c3144]/14 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[#1e3246]/14 flex items-center justify-center shrink-0">
                      <Users
                        className={`w-4 h-4 ${
                          isDarkerTone ? 'text-[#181c38]' : 'text-[#1b364a]'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`text-[13px] font-bold font-mono-num leading-tight truncate ${
                          isDarkerTone ? 'text-[#11152c]' : 'text-[#132535]'
                        }`}
                      >
                        {formatNumberId(app.openCount)}× dibuka
                      </p>
                      <p
                        className={`text-[11.5px] font-medium font-mono-num leading-tight truncate ${
                          isDarkerTone ? 'text-[#262b4d]' : 'text-[#2e485c]'
                        }`}
                      >
                        {formatNumberId(app.uniqueVisitors)} pengguna
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#183145] group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
                    {isPaid && !isUnlocked ? 'Info Bayar' : 'Detail'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
