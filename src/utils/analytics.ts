import {
  ACCENT_TONES,
  APP_CATEGORIES,
  ICON_PRESETS,
  PRICING_TYPES,
  type AccessLogEntry,
  type AccessRequestInput,
  type AppCard,
  type AppCardInput,
  type AppCategory,
  type AppReview,
  type AppReviewInput,
  type AppUsageShare,
  type DailyOpenPoint,
  type PricingFilter,
  type ReviewDistributionItem,
  type ReviewStats,
  type VisitorSummary,
} from '../types/app';

export type SortOrder = 'popular' | 'newest' | 'name';

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof AppCardInput, string>>;
}

export interface AccessRequestValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof AccessRequestInput, string>>;
}

export interface AppReviewValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof AppReviewInput, string>>;
}

const URL_REGEX = /^https?:\/\/.+/i;

/**
 * Generates a Firestore-safe document ID matching ^[a-zA-Z0-9_\-]+$ (max 64 chars).
 */
export function normalizeAppId(name: string, suffix?: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  const base = slug || 'app';
  const cleanSuffix = (suffix ?? Date.now().toString(36))
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 16);
  return `${base}-${cleanSuffix}`.slice(0, 64);
}

/**
 * Builds a deterministic Firestore-safe document ID for /paidGrants/{appId}__{grantKey}.
 */
export function buildGrantDocId(appId: string, grantKey: string): string {
  const cleanApp = appId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  const cleanKey = grantKey.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  return `${cleanApp}__${cleanKey}`.slice(0, 128);
}

/**
 * Generates a readable, Firestore-safe unlock code (e.g. ALIEF-7K9M2P).
 */
export function generateAccessCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i += 1) {
    part += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `ALIEF-${part}`;
}

/**
 * Determines whether a visitor currently has unlocked access to launch an app.
 * Free apps are always accessible; paid apps require an active admin grant or admin role.
 */
export function hasUnlockedAppAccess(
  app: Pick<AppCard, 'id' | 'pricingType'>,
  unlockedAppIds: readonly string[],
  isAdmin = false
): boolean {
  if (app.pricingType !== 'paid') return true;
  if (isAdmin) return true;
  return unlockedAppIds.includes(app.id);
}

export interface VisitorNameValidationResult {
  valid: boolean;
  cleaned: string;
  error?: string;
}

const GENERIC_VISITOR_NAMES = new Set([
  'pengunjung',
  'guest',
  'anonim',
  'anonymous',
  'user',
  'tamu',
]);

/**
 * Ensures visitors enter an actual name (>= 2 letters, not just initials or generic placeholders)
 * so every entry and management log shows who accessed the app.
 */
export function validateVisitorDisplayName(
  rawName: string
): VisitorNameValidationResult {
  const cleaned = rawName.trim().replace(/\s+/g, ' ').slice(0, 60);
  const alnum = cleaned.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '');
  if (alnum.length < 2) {
    return {
      valid: false,
      cleaned,
      error: 'Masukkan nama Anda (minimal 2 huruf, bukan hanya inisial).',
    };
  }

  const tokens = cleaned.split(' ').filter(Boolean);
  const allSingleInitials = tokens.every(
    (token) => token.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '').length <= 1
  );
  if (allSingleInitials) {
    return {
      valid: false,
      cleaned,
      error: 'Tulis nama Anda, bukan hanya inisial (contoh: Budi Santoso).',
    };
  }

  if (GENERIC_VISITOR_NAMES.has(cleaned.toLowerCase())) {
    return {
      valid: false,
      cleaned,
      error:
        'Gunakan nama asli atau nama panggilan Anda (bukan "Pengunjung" atau "Tamu").',
    };
  }

  return { valid: true, cleaned };
}

export interface GeoLocationPayload {
  city?: string | null;
  region?: string | null;
  regionName?: string | null;
  cityName?: string | null;
  country?: string | null;
  country_name?: string | null;
  countryName?: string | null;
}

/**
 * Formats coarse city/region/country fields into a compact <= 100 char location string.
 */
export function formatLocationFromGeoResponse(
  payload: GeoLocationPayload | null | undefined
): string {
  if (!payload || typeof payload !== 'object') return '';
  const city = String(payload.city ?? payload.cityName ?? '').trim();
  const region = String(payload.region ?? payload.regionName ?? '').trim();
  const country = String(
    payload.country_name ?? payload.countryName ?? payload.country ?? ''
  ).trim();

  const parts: string[] = [];
  for (const part of [city, region, country]) {
    if (!part) continue;
    const alreadyExists = parts.some(
      (existingPart) => existingPart.toLowerCase() === part.toLowerCase()
    );
    if (!alreadyExists) {
      parts.push(part);
    }
  }

  return parts.join(', ').slice(0, 100);
}

/**
 * Derives a clean regional fallback label from the browser's IANA timezone when
 * IP geolocation is unavailable or blocked.
 */
export function deriveFallbackLocationLabel(timeZone?: string): string {
  const tz = (timeZone ?? '').trim();
  if (!tz) return 'Lokasi tidak diketahui';
  if (tz === 'Asia/Jakarta' || tz === 'Asia/Pontianak') {
    return `Wilayah WIB (${tz})`.slice(0, 100);
  }
  if (tz === 'Asia/Makassar') {
    return `Wilayah WITA (${tz})`.slice(0, 100);
  }
  if (tz === 'Asia/Jayapura') {
    return `Wilayah WIT (${tz})`.slice(0, 100);
  }
  return `Zona ${tz}`.slice(0, 100);
}

/**
 * Validates app card form input against the exact firebase-blueprint.json schema bounds.
 */
export function validateAppInput(input: AppCardInput): ValidationResult {
  const errors: Partial<Record<keyof AppCardInput, string>> = {};

  const name = input.name.trim();
  if (!name || name.length > 80) {
    errors.name = 'Nama aplikasi wajib diisi (maksimal 80 karakter).';
  }

  const shortDescription = input.shortDescription.trim();
  if (!shortDescription || shortDescription.length > 180) {
    errors.shortDescription = 'Ringkasan singkat wajib diisi (maksimal 180 karakter).';
  }

  const fullDescription = input.fullDescription.trim();
  if (!fullDescription || fullDescription.length > 2000) {
    errors.fullDescription = 'Penjelasan lengkap wajib diisi (maksimal 2000 karakter).';
  }

  if (!APP_CATEGORIES.includes(input.category)) {
    errors.category = 'Pilih kategori aplikasi yang valid.';
  }

  const developer = input.developer.trim();
  if (!developer || developer.length > 80) {
    errors.developer = 'Nama pengembang wajib diisi (maksimal 80 karakter).';
  }

  const targetUrl = input.targetUrl.trim();
  if (
    targetUrl.length < 8 ||
    targetUrl.length > 500 ||
    !URL_REGEX.test(targetUrl)
  ) {
    errors.targetUrl = 'URL tujuan wajib diawali https:// atau http:// (maksimal 500 karakter).';
  }

  if (!ICON_PRESETS.includes(input.iconPreset)) {
    errors.iconPreset = 'Preset ikon tidak valid.';
  }

  const customIconUrl = input.customIconUrl.trim();
  if (input.iconPreset === 'custom') {
    if (!customIconUrl || !URL_REGEX.test(customIconUrl) || customIconUrl.length > 500) {
      errors.customIconUrl = 'URL ikon kustom wajib diawali https:// atau http://.';
    }
  } else if (customIconUrl.length > 500) {
    errors.customIconUrl = 'URL ikon terlalu panjang (maksimal 500 karakter).';
  }

  if (!ACCENT_TONES.includes(input.accentTone)) {
    errors.accentTone = 'Warna kartu tidak valid.';
  }

  const version = input.version.trim();
  if (!version || version.length > 24) {
    errors.version = 'Versi aplikasi wajib diisi (maksimal 24 karakter).';
  }

  const platform = input.platform.trim();
  if (!platform || platform.length > 40) {
    errors.platform = 'Platform wajib diisi (maksimal 40 karakter).';
  }

  if (!Number.isFinite(input.rating) || input.rating < 1 || input.rating > 5) {
    errors.rating = 'Rating harus antara 1.0 hingga 5.0.';
  }

  const cleanFeatures = input.features.map((f) => f.trim()).filter(Boolean);
  if (cleanFeatures.length > 8) {
    errors.features = 'Maksimal 8 poin fitur unggulan.';
  } else if (cleanFeatures.some((f) => f.length > 120)) {
    errors.features = 'Setiap poin fitur maksimal 120 karakter.';
  }

  if (!PRICING_TYPES.includes(input.pricingType)) {
    errors.pricingType = 'Pilih jenis akses (Gratis atau Berbayar).';
  }

  const priceLabel = input.priceLabel.trim();
  const paymentMethods = input.paymentMethods.trim();
  const paymentInstructions = input.paymentInstructions.trim();
  const paymentContact = input.paymentContact.trim();

  if (input.pricingType === 'paid') {
    if (!priceLabel || priceLabel.length > 40) {
      errors.priceLabel = 'Harga wajib diisi untuk aplikasi berbayar (maks. 40 karakter).';
    }
    if (!paymentMethods || paymentMethods.length > 300) {
      errors.paymentMethods =
        'Metode pembayaran wajib diisi untuk aplikasi berbayar (maks. 300 karakter).';
    }
    if (!paymentInstructions || paymentInstructions.length > 1000) {
      errors.paymentInstructions =
        'Penjelasan / cara pembayaran wajib diisi (maks. 1000 karakter).';
    }
  } else {
    if (priceLabel.length > 40) errors.priceLabel = 'Maksimal 40 karakter.';
    if (paymentMethods.length > 300) errors.paymentMethods = 'Maksimal 300 karakter.';
    if (paymentInstructions.length > 1000)
      errors.paymentInstructions = 'Maksimal 1000 karakter.';
  }

  if (paymentContact.length > 200) {
    errors.paymentContact = 'Kontak konfirmasi maksimal 200 karakter.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates buyer payment confirmation request inputs against firebase-blueprint.json bounds.
 */
export function validateAccessRequestInput(
  input: AccessRequestInput
): AccessRequestValidationResult {
  const errors: Partial<Record<keyof AccessRequestInput, string>> = {};

  const buyerName = input.buyerName.trim();
  if (!buyerName || buyerName.length > 80) {
    errors.buyerName = 'Nama pembeli wajib diisi (maksimal 80 karakter).';
  }

  const buyerContact = input.buyerContact.trim();
  if (buyerContact.length < 3 || buyerContact.length > 120) {
    errors.buyerContact = 'WhatsApp atau email wajib diisi (minimal 3 karakter).';
  }

  const paymentMethod = input.paymentMethod.trim();
  if (!paymentMethod || paymentMethod.length > 80) {
    errors.paymentMethod = 'Pilih atau tulis metode pembayaran yang digunakan.';
  }

  const paymentNote = input.paymentNote.trim();
  if (!paymentNote || paymentNote.length > 400) {
    errors.paymentNote =
      'Tulis keterangan pembayaran / nama pengirim atau nomor referensi (maks. 400 karakter).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates user rating (1-5 integer) and comment inputs against firebase-blueprint.json bounds.
 */
export function validateAppReviewInput(
  input: AppReviewInput
): AppReviewValidationResult {
  const errors: Partial<Record<keyof AppReviewInput, string>> = {};

  const reviewerName = input.reviewerName.trim();
  if (!reviewerName || reviewerName.length > 60) {
    errors.reviewerName = 'Nama pengulas wajib diisi (maksimal 60 karakter).';
  }

  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    errors.rating = 'Pilih penilaian bintang antara 1 hingga 5.';
  }

  const comment = input.comment.trim();
  if (!comment || comment.length > 600) {
    errors.comment = 'Komentar wajib diisi (maksimal 600 karakter).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Computes real-time average rating, review count, and 5-to-1 star distribution.
 * Falls back cleanly to the app's editorial rating when no user reviews exist yet.
 */
export function computeReviewStats(
  reviews: readonly AppReview[],
  fallbackRating: number
): ReviewStats {
  const counts: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  let sum = 0;
  let validCount = 0;

  for (const rev of reviews) {
    if (!rev.isVisible) continue;
    const rounded = Math.round(rev.rating);
    if (rounded >= 1 && rounded <= 5) {
      const star = rounded as 1 | 2 | 3 | 4 | 5;
      counts[star] += 1;
      sum += star;
      validCount += 1;
    }
  }

  const distribution: ReviewDistributionItem[] = ([5, 4, 3, 2, 1] as const).map(
    (stars) => ({
      stars,
      count: counts[stars],
      percentage: validCount > 0 ? Math.round((counts[stars] / validCount) * 100) : 0,
    })
  );

  const averageRating =
    validCount > 0 ? Math.round((sum / validCount) * 10) / 10 : 0;

  return {
    averageRating,
    totalReviews: validCount,
    hasUserReviews: validCount > 0,
    distribution,
  };
}

/**
 * Filters and sorts catalog applications for visitor & admin views.
 */
export function filterApps(
  apps: readonly AppCard[],
  searchQuery: string,
  category: AppCategory | 'Semua',
  sortBy: SortOrder = 'popular',
  onlyPublished = true,
  pricingFilter: PricingFilter = 'all'
): AppCard[] {
  const q = searchQuery.trim().toLowerCase();

  const filtered = apps.filter((app) => {
    if (onlyPublished && !app.isPublished) return false;
    if (category !== 'Semua' && app.category !== category) return false;
    if (pricingFilter !== 'all' && app.pricingType !== pricingFilter) return false;
    if (!q) return true;
    return (
      app.name.toLowerCase().includes(q) ||
      app.shortDescription.toLowerCase().includes(q) ||
      app.developer.toLowerCase().includes(q) ||
      app.category.toLowerCase().includes(q) ||
      (app.pricingType === 'paid' ? 'berbayar paid' : 'gratis free').includes(q)
    );
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'popular') {
      if (b.openCount !== a.openCount) return b.openCount - a.openCount;
      return b.uniqueVisitors - a.uniqueVisitors;
    }
    if (sortBy === 'newest') {
      return b.createdAtMs - a.createdAtMs;
    }
    return a.name.localeCompare(b.name, 'id');
  });
}

/**
 * Aggregates access logs per visitor so Admin knows who accessed which app and how many times.
 */
export function summarizeVisitors(logs: readonly AccessLogEntry[]): VisitorSummary[] {
  const map = new Map<
    string,
    {
      visitorId: string;
      visitorName: string;
      deviceLabel: string;
      locationLabel: string;
      totalOpens: number;
      lastOpenedAtMs: number;
      apps: Map<string, { appId: string; appName: string; count: number }>;
    }
  >();

  for (const log of logs) {
    let record = map.get(log.visitorId);
    if (!record) {
      record = {
        visitorId: log.visitorId,
        visitorName: log.visitorName,
        deviceLabel: log.deviceLabel,
        locationLabel: log.locationLabel?.trim() || '',
        totalOpens: 0,
        lastOpenedAtMs: log.openedAtMs,
        apps: new Map(),
      };
      map.set(log.visitorId, record);
    }

    record.totalOpens += 1;
    if (log.openedAtMs >= record.lastOpenedAtMs) {
      record.lastOpenedAtMs = log.openedAtMs;
      record.visitorName = log.visitorName;
      record.deviceLabel = log.deviceLabel;
      if (log.locationLabel?.trim()) {
        record.locationLabel = log.locationLabel.trim();
      }
    } else if (!record.locationLabel && log.locationLabel?.trim()) {
      record.locationLabel = log.locationLabel.trim();
    }

    const appEntry = record.apps.get(log.appId);
    if (appEntry) {
      appEntry.count += 1;
      appEntry.appName = log.appName;
    } else {
      record.apps.set(log.appId, {
        appId: log.appId,
        appName: log.appName,
        count: 1,
      });
    }
  }

  return Array.from(map.values())
    .map((item) => {
      const perAppCounts = Array.from(item.apps.values()).sort(
        (a, b) => b.count - a.count
      );
      return {
        visitorId: item.visitorId,
        visitorName: item.visitorName,
        deviceLabel: item.deviceLabel,
        locationLabel: item.locationLabel || undefined,
        totalOpens: item.totalOpens,
        uniqueAppsCount: perAppCounts.length,
        lastOpenedAtMs: item.lastOpenedAtMs,
        perAppCounts,
      };
    })
    .sort((a, b) => {
      if (b.totalOpens !== a.totalOpens) return b.totalOpens - a.totalOpens;
      return b.lastOpenedAtMs - a.lastOpenedAtMs;
    });
}

const DAY_LABELS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes a 7-day open count bar series ending on referenceDate (default: now).
 */
export function computeDailyOpenSeries(
  logs: readonly AccessLogEntry[],
  referenceDate: Date = new Date()
): DailyOpenPoint[] {
  const days: DailyOpenPoint[] = [];
  const countsByKey = new Map<string, number>();

  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(referenceDate);
    dt.setHours(0, 0, 0, 0);
    dt.setDate(dt.getDate() - offset);
    const key = toLocalDateKey(dt);
    countsByKey.set(key, 0);
    days.push({
      dateKey: key,
      label: DAY_LABELS_ID[dt.getDay()],
      count: 0,
    });
  }

  for (const log of logs) {
    const key = toLocalDateKey(new Date(log.openedAtMs));
    if (countsByKey.has(key)) {
      countsByKey.set(key, (countsByKey.get(key) ?? 0) + 1);
    }
  }

  return days.map((point) => ({
    ...point,
    count: countsByKey.get(point.dateKey) ?? 0,
  }));
}

const DONUT_PALETTE = [
  '#3e82b8',
  '#2f7a88',
  '#6c6aa8',
  '#8aa0b2',
  '#569e94',
];

/**
 * Computes top app open share percentages for the Admin donut chart.
 */
export function computeTopAppShares(apps: readonly AppCard[]): AppUsageShare[] {
  const sorted = [...apps]
    .filter((a) => a.openCount > 0)
    .sort((a, b) => b.openCount - a.openCount);

  const totalOpens = sorted.reduce((acc, item) => acc + item.openCount, 0);
  if (totalOpens <= 0) return [];

  const topFour = sorted.slice(0, 4);
  const rest = sorted.slice(4);
  const restOpens = rest.reduce((acc, item) => acc + item.openCount, 0);

  const shares: AppUsageShare[] = topFour.map((app, index) => ({
    appId: app.id,
    appName: app.name,
    openCount: app.openCount,
    percentage: Math.round((app.openCount / totalOpens) * 100),
    color: DONUT_PALETTE[index % DONUT_PALETTE.length],
  }));

  if (restOpens > 0) {
    shares.push({
      appId: '__other__',
      appName: 'Lainnya',
      openCount: restOpens,
      percentage: Math.max(
        1,
        100 - shares.reduce((acc, item) => acc + item.percentage, 0)
      ),
      color: DONUT_PALETTE[4],
    });
  }

  return shares;
}

export function formatNumberId(value: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.max(0, Math.floor(value)));
}

export function formatDateTimeId(ms?: number): string {
  if (!ms) return 'Belum dibuka';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function getTimeGreetingId(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

/**
 * Translates Firebase Auth sign-in errors into clear, actionable Indonesian messages.
 * Returns null for benign user cancellations (popup-closed-by-user / cancelled-popup-request).
 */
export function formatFirebaseAuthError(
  err: unknown,
  hostname = ''
): string | null {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const combined = `${code} ${msg}`.toLowerCase();

  if (
    combined.includes('popup-closed-by-user') ||
    combined.includes('cancelled-popup-request')
  ) {
    return null;
  }

  if (combined.includes('unauthorized-domain')) {
    const hostLabel = hostname ? ` (${hostname})` : '';
    return `Domain situs ini${hostLabel} belum terdaftar di Firebase Authorized Domains. Tambahkan domain tersebut di Firebase Console → Authentication → Settings → Authorized domains.`;
  }

  if (combined.includes('popup-blocked')) {
    return 'Pop-up login Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu klik Masuk lagi.';
  }

  if (combined.includes('operation-not-allowed')) {
    return 'Metode login Google belum diaktifkan di Firebase Console (Authentication → Sign-in method).';
  }

  if (combined.includes('network-request-failed')) {
    return 'Koneksi internet bermasalah saat menghubungi Google Sign-In. Periksa jaringan Anda lalu coba lagi.';
  }

  if (combined.includes('internal-error') || combined.includes('web-storage-unsupported')) {
    return 'Browser membatasi penyimpanan sesi login (third-party cookies / iframe). Buka situs di tab penuh atau izinkan cookies untuk login.';
  }

  const detailCode = code ? ` (${code})` : '';
  return `Proses login Google gagal${detailCode}. Pastikan pop-up browser diizinkan dan domain sudah terdaftar di Firebase.`;
}
