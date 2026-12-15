import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGrantDocId,
  computeDailyOpenSeries,
  computeReviewStats,
  computeTopAppShares,
  deriveFallbackLocationLabel,
  filterApps,
  formatFirebaseAuthError,
  formatLocationFromGeoResponse,
  generateAccessCode,
  hasUnlockedAppAccess,
  normalizeAppId,
  summarizeVisitors,
  validateAccessRequestInput,
  validateAppInput,
  validateAppReviewInput,
  validateVisitorDisplayName,
} from './analytics';
import type { AccessLogEntry, AppCard, AppCardInput, AppReview } from '../types/app';

const SAMPLE_APPS: AppCard[] = [
  {
    id: 'catatan-pintar',
    name: 'Catatan Pintar',
    shortDescription: 'Catatan harian dan daftar tugas kolaboratif.',
    fullDescription: 'Aplikasi produktivitas lengkap untuk mencatat ide.',
    category: 'Produktivitas',
    developer: 'Alief Production',
    targetUrl: 'https://keep.google.com',
    iconPreset: 'productivity',
    customIconUrl: '',
    accentTone: 'teal',
    version: '2.4.0',
    platform: 'Web App',
    rating: 4.9,
    features: ['Sinkronisasi real-time', 'Daftar ceklis cepat'],
    pricingType: 'free',
    priceLabel: 'Gratis',
    paymentMethods: '',
    paymentInstructions: '',
    paymentContact: '',
    isPublished: true,
    isFeatured: true,
    openCount: 120,
    uniqueVisitors: 45,
    createdAtMs: 1700000000000,
    updatedAtMs: 1700000000000,
  },
  {
    id: 'dompet-harian',
    name: 'Dompet Harian Pro',
    shortDescription: 'Pencatat keuangan dan anggaran bulanan.',
    fullDescription: 'Pantau pemasukan dan pengeluaran harian secara otomatis.',
    category: 'Keuangan',
    developer: 'Alief Production',
    targetUrl: 'https://docs.google.com/spreadsheets',
    iconPreset: 'finance',
    customIconUrl: '',
    accentTone: 'lavender',
    version: '1.8.2',
    platform: 'Web App',
    rating: 4.8,
    features: ['Laporan bulanan'],
    pricingType: 'paid',
    priceLabel: 'Rp 35.000',
    paymentMethods: 'QRIS · Transfer BCA · DANA',
    paymentInstructions: 'Transfer sesuai nominal lalu konfirmasi ke admin.',
    paymentContact: 'aliefcorp.app@gmail.com',
    isPublished: true,
    isFeatured: false,
    openCount: 80,
    uniqueVisitors: 30,
    createdAtMs: 1700005000000,
    updatedAtMs: 1700005000000,
  },
  {
    id: 'internal-draft',
    name: 'Draft Rahasia',
    shortDescription: 'Belum dipublikasikan.',
    fullDescription: 'Hanya untuk admin.',
    category: 'Utilitas',
    developer: 'Tim Internal',
    targetUrl: 'https://example.com/draft',
    iconPreset: 'utility',
    customIconUrl: '',
    accentTone: 'slate',
    version: '0.9.0',
    platform: 'Web App',
    rating: 4.5,
    features: [],
    pricingType: 'free',
    priceLabel: 'Gratis',
    paymentMethods: '',
    paymentInstructions: '',
    paymentContact: '',
    isPublished: false,
    isFeatured: false,
    openCount: 0,
    uniqueVisitors: 0,
    createdAtMs: 1700010000000,
    updatedAtMs: 1700010000000,
  },
];

test('normalizeAppId creates Firestore-safe alphanumeric IDs', () => {
  const id = normalizeAppId('Catatan Pintar! #1 (Beta)', 'abc123');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.equal(id, 'catatan-pintar-1-beta-abc123');
});

test('buildGrantDocId and generateAccessCode produce Firestore-safe keys', () => {
  const grantId = buildGrantDocId('dompet-harian', 'vis_ab12_xy90');
  assert.equal(grantId, 'dompet-harian__vis_ab12_xy90');
  assert.match(grantId, /^[a-zA-Z0-9_-]+$/);

  const code = generateAccessCode();
  assert.match(code, /^ALIEF-[A-Z0-9]{6}$/);
});

test('hasUnlockedAppAccess allows free apps unconditionally and gates paid apps until granted', () => {
  const freeApp = SAMPLE_APPS[0];
  const paidApp = SAMPLE_APPS[1];

  assert.equal(hasUnlockedAppAccess(freeApp, [], false), true);
  assert.equal(hasUnlockedAppAccess(paidApp, [], false), false);
  assert.equal(hasUnlockedAppAccess(paidApp, ['dompet-harian'], false), true);
  assert.equal(hasUnlockedAppAccess(paidApp, [], true), true);
});

test('validateAppInput rejects invalid URLs, empty fields, oversized features, and incomplete paid info', () => {
  const invalidInput: AppCardInput = {
    name: '',
    shortDescription: 'Ok',
    fullDescription: 'Ok',
    category: 'Produktivitas',
    developer: 'Dev',
    targetUrl: 'ftp://not-http.example',
    iconPreset: 'productivity',
    customIconUrl: '',
    accentTone: 'teal',
    version: '1.0',
    platform: 'Web App',
    rating: 6,
    features: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
    pricingType: 'paid',
    priceLabel: '',
    paymentMethods: '',
    paymentInstructions: '',
    paymentContact: '',
    isPublished: true,
    isFeatured: false,
  };

  const result = validateAppInput(invalidInput);
  assert.equal(result.valid, false);
  assert.ok(result.errors.name);
  assert.ok(result.errors.targetUrl);
  assert.ok(result.errors.rating);
  assert.ok(result.errors.features);
  assert.ok(result.errors.priceLabel);
  assert.ok(result.errors.paymentMethods);
  assert.ok(result.errors.paymentInstructions);
});

test('validateAppInput accepts valid free and paid blueprint-compliant payloads', () => {
  const validPaid: AppCardInput = {
    name: 'Studio Kreatif Pro',
    shortDescription: 'Editor grafis cepat di browser.',
    fullDescription: 'Buat desain poster dan presentasi tanpa instalasi.',
    category: 'Kreatif',
    developer: 'Alief Production',
    targetUrl: 'https://www.canva.com',
    iconPreset: 'creative',
    customIconUrl: '',
    accentTone: 'ice',
    version: '3.1.0',
    platform: 'Web App',
    rating: 4.9,
    features: ['Template siap pakai', 'Ekspor HD'],
    pricingType: 'paid',
    priceLabel: 'Rp 49.000',
    paymentMethods: 'QRIS · Transfer BCA · DANA',
    paymentInstructions: 'Transfer lalu kirim bukti lewat form konfirmasi.',
    paymentContact: 'aliefcorp.app@gmail.com',
    isPublished: true,
    isFeatured: true,
  };

  const result = validateAppInput(validPaid);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
});

test('validateAppInput accepts all expanded icon presets and card colors and rejects unknown values', () => {
  const baseFree: AppCardInput = {
    name: 'Musik Studio',
    shortDescription: 'Aplikasi pemutar dan mixer audio ringan.',
    fullDescription: 'Putar dan kelola daftar audio langsung di browser.',
    category: 'Hiburan',
    developer: 'Alief Production',
    targetUrl: 'https://aliefstore.vercel.app',
    iconPreset: 'music',
    customIconUrl: '',
    accentTone: 'coral',
    version: '1.0.0',
    platform: 'Web App',
    rating: 5,
    features: ['Audio jernih'],
    pricingType: 'free',
    priceLabel: 'Gratis',
    paymentMethods: '',
    paymentInstructions: '',
    paymentContact: '',
    isPublished: true,
    isFeatured: false,
  };

  for (const preset of ['rocket', 'gamepad', 'music', 'camera', 'code', 'shopping', 'shield', 'sparkles', 'globe'] as const) {
    const res = validateAppInput({ ...baseFree, iconPreset: preset });
    assert.equal(res.valid, true, `Expected preset ${preset} to be valid`);
  }

  for (const tone of ['mint', 'peach', 'amber', 'rose', 'sky', 'coral'] as const) {
    const res = validateAppInput({ ...baseFree, accentTone: tone });
    assert.equal(res.valid, true, `Expected tone ${tone} to be valid`);
  }

  const invalidTone = validateAppInput({
    ...baseFree,
    iconPreset: 'invalid-icon' as AppCardInput['iconPreset'],
    accentTone: 'neon-pink' as AppCardInput['accentTone'],
  });
  assert.equal(invalidTone.valid, false);
  assert.ok(invalidTone.errors.iconPreset);
  assert.ok(invalidTone.errors.accentTone);
});

test('validateAccessRequestInput validates buyer payment confirmation fields', () => {
  const invalid = validateAccessRequestInput({
    buyerName: '',
    buyerContact: '1',
    paymentMethod: '',
    paymentNote: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.buyerName);
  assert.ok(invalid.errors.buyerContact);
  assert.ok(invalid.errors.paymentMethod);
  assert.ok(invalid.errors.paymentNote);

  const valid = validateAccessRequestInput({
    buyerName: 'Budi Santoso',
    buyerContact: '08123456789',
    paymentMethod: 'QRIS',
    paymentNote: 'Sudah transfer Rp 35.000 a.n Budi Santoso',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('filterApps excludes unpublished drafts and filters by category, search, and pricingFilter', () => {
  const publicAll = filterApps(SAMPLE_APPS, '', 'Semua', 'popular', true, 'all');
  assert.equal(publicAll.length, 2);
  assert.equal(publicAll[0].id, 'catatan-pintar');

  const freeOnly = filterApps(SAMPLE_APPS, '', 'Semua', 'popular', true, 'free');
  assert.equal(freeOnly.length, 1);
  assert.equal(freeOnly[0].id, 'catatan-pintar');

  const paidOnly = filterApps(SAMPLE_APPS, '', 'Semua', 'popular', true, 'paid');
  assert.equal(paidOnly.length, 1);
  assert.equal(paidOnly[0].id, 'dompet-harian');

  const adminAll = filterApps(SAMPLE_APPS, 'rahasia', 'Semua', 'newest', false, 'all');
  assert.equal(adminAll.length, 1);
  assert.equal(adminAll[0].id, 'internal-draft');
});

test('summarizeVisitors tracks who opened which app and exact per-app counts', () => {
  const logs: AccessLogEntry[] = [
    {
      id: 'l1',
      appId: 'catatan-pintar',
      appName: 'Catatan Pintar',
      visitorId: 'vis-budi',
      visitorName: 'Budi Santoso',
      deviceLabel: 'Chrome · Desktop',
      openedAtMs: 1700001000000,
    },
    {
      id: 'l2',
      appId: 'catatan-pintar',
      appName: 'Catatan Pintar',
      visitorId: 'vis-budi',
      visitorName: 'Budi Santoso',
      deviceLabel: 'Chrome · Desktop',
      openedAtMs: 1700002000000,
    },
    {
      id: 'l3',
      appId: 'dompet-harian',
      appName: 'Dompet Harian Pro',
      visitorId: 'vis-budi',
      visitorName: 'Budi Santoso',
      deviceLabel: 'Chrome · Desktop',
      openedAtMs: 1700003000000,
    },
    {
      id: 'l4',
      appId: 'dompet-harian',
      appName: 'Dompet Harian Pro',
      visitorId: 'vis-sari',
      visitorName: 'Sari Dewi',
      deviceLabel: 'Safari · Mobile',
      openedAtMs: 1700004000000,
    },
  ];

  const summaries = summarizeVisitors(logs);
  assert.equal(summaries.length, 2);
  assert.equal(summaries[0].visitorName, 'Budi Santoso');
  assert.equal(summaries[0].totalOpens, 3);
  assert.equal(summaries[0].uniqueAppsCount, 2);
  assert.deepEqual(summaries[0].perAppCounts, [
    { appId: 'catatan-pintar', appName: 'Catatan Pintar', count: 2 },
    { appId: 'dompet-harian', appName: 'Dompet Harian Pro', count: 1 },
  ]);
  assert.equal(summaries[1].visitorName, 'Sari Dewi');
  assert.equal(summaries[1].totalOpens, 1);
});

test('computeDailyOpenSeries buckets opens across the last 7 days', () => {
  const ref = new Date(2026, 10, 22, 12, 0, 0);
  const yesterday = new Date(2026, 10, 21, 9, 30, 0).getTime();
  const today = new Date(2026, 10, 22, 10, 0, 0).getTime();

  const logs: AccessLogEntry[] = [
    {
      id: '1',
      appId: 'catatan-pintar',
      appName: 'Catatan Pintar',
      visitorId: 'v1',
      visitorName: 'Ayu',
      deviceLabel: 'Chrome · Desktop',
      openedAtMs: today,
    },
    {
      id: '2',
      appId: 'catatan-pintar',
      appName: 'Catatan Pintar',
      visitorId: 'v2',
      visitorName: 'Raka',
      deviceLabel: 'Chrome · Desktop',
      openedAtMs: today,
    },
    {
      id: '3',
      appId: 'dompet-harian',
      appName: 'Dompet Harian Pro',
      visitorId: 'v1',
      visitorName: 'Ayu',
      deviceLabel: 'Chrome · Desktop',
      openedAtMs: yesterday,
    },
  ];

  const series = computeDailyOpenSeries(logs, ref);
  assert.equal(series.length, 7);
  assert.equal(series[5].count, 1);
  assert.equal(series[6].count, 2);
});

test('computeTopAppShares computes accurate percentages', () => {
  const shares = computeTopAppShares(SAMPLE_APPS);
  assert.equal(shares.length, 2);
  assert.equal(shares[0].appId, 'catatan-pintar');
  assert.equal(shares[0].percentage, 60);
  assert.equal(shares[1].appId, 'dompet-harian');
  assert.equal(shares[1].percentage, 40);
});

test('validateAppReviewInput enforces name, 1-5 integer star rating, and comment bounds', () => {
  const invalid = validateAppReviewInput({
    reviewerName: '   ',
    rating: 0,
    comment: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.reviewerName);
  assert.ok(invalid.errors.rating);
  assert.ok(invalid.errors.comment);

  const valid = validateAppReviewInput({
    reviewerName: 'Nadia Putri',
    rating: 5,
    comment: 'Sangat membantu kerja tim setiap hari!',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('computeReviewStats calculates average rating, total visible count, and star distribution', () => {
  const emptyStats = computeReviewStats([], 4.8);
  assert.equal(emptyStats.averageRating, 0);
  assert.equal(emptyStats.totalReviews, 0);
  assert.equal(emptyStats.hasUserReviews, false);

  const reviews: AppReview[] = [
    {
      id: 'r1',
      appId: 'catatan-pintar',
      appName: 'Catatan Pintar',
      reviewerName: 'Nadia',
      rating: 5,
      comment: 'Bagus sekali',
      isVisible: true,
      createdAtMs: 1700001000000,
    },
    {
      id: 'r2',
      appId: 'catatan-pintar',
      appName: 'Catatan Pintar',
      reviewerName: 'Rafi',
      rating: 4,
      comment: 'Cukup cepat',
      isVisible: true,
      createdAtMs: 1700002000000,
    },
    {
      id: 'r3',
      appId: 'catatan-pintar',
      appName: 'Catatan Pintar',
      reviewerName: 'Hidden',
      rating: 1,
      comment: 'Spam',
      isVisible: false,
      createdAtMs: 1700003000000,
    },
  ];

  const stats = computeReviewStats(reviews, 4.8);
  assert.equal(stats.totalReviews, 2);
  assert.equal(stats.hasUserReviews, true);
  assert.equal(stats.averageRating, 4.5);
  assert.equal(stats.distribution[0].stars, 5);
  assert.equal(stats.distribution[0].count, 1);
  assert.equal(stats.distribution[0].percentage, 50);
  assert.equal(stats.distribution[1].stars, 4);
  assert.equal(stats.distribution[1].count, 1);
  assert.equal(stats.distribution[1].percentage, 50);
});

test('formatFirebaseAuthError translates auth error codes accurately', () => {
  assert.equal(
    formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' }),
    null
  );

  const unauthDomain = formatFirebaseAuthError(
    { code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' },
    'alief-store.vercel.app'
  );
  assert.ok(unauthDomain?.includes('alief-store.vercel.app'));
  assert.ok(unauthDomain?.includes('Authorized domains'));

  const blocked = formatFirebaseAuthError({ code: 'auth/popup-blocked' });
  assert.ok(blocked?.includes('diblokir'));
});

test('validateVisitorDisplayName rejects empty, initials-only, and generic placeholders, and accepts full names', () => {
  assert.equal(validateVisitorDisplayName('').valid, false);
  assert.equal(validateVisitorDisplayName('A').valid, false);
  assert.equal(validateVisitorDisplayName('A.').valid, false);
  assert.equal(validateVisitorDisplayName('A. B.').valid, false);
  assert.equal(validateVisitorDisplayName('Pengunjung').valid, false);
  assert.equal(validateVisitorDisplayName('Guest').valid, false);

  const okShort = validateVisitorDisplayName('Adi');
  assert.equal(okShort.valid, true);
  assert.equal(okShort.cleaned, 'Adi');

  const okFull = validateVisitorDisplayName('  Budi   Santoso  ');
  assert.equal(okFull.valid, true);
  assert.equal(okFull.cleaned, 'Budi Santoso');
});

test('formatLocationFromGeoResponse and deriveFallbackLocationLabel format coarse locations safely', () => {
  assert.equal(
    formatLocationFromGeoResponse({
      city: 'Bandung',
      region: 'Jawa Barat',
      country: 'Indonesia',
    }),
    'Bandung, Jawa Barat, Indonesia'
  );

  // Deduplicates city === region (e.g., Jakarta / Singapore)
  assert.equal(
    formatLocationFromGeoResponse({
      city: 'Jakarta',
      region: 'Jakarta',
      country_name: 'Indonesia',
    }),
    'Jakarta, Indonesia'
  );

  assert.equal(formatLocationFromGeoResponse(null), '');
  assert.equal(deriveFallbackLocationLabel('Asia/Jakarta'), 'Wilayah WIB (Asia/Jakarta)');
  assert.equal(deriveFallbackLocationLabel('Asia/Makassar'), 'Wilayah WITA (Asia/Makassar)');
  assert.equal(deriveFallbackLocationLabel('Asia/Jayapura'), 'Wilayah WIT (Asia/Jayapura)');
  assert.equal(deriveFallbackLocationLabel('Asia/Singapore'), 'Zona Asia/Singapore');

  const summaries = summarizeVisitors([
    {
      id: 'l1',
      appId: 'catatan-pintar',
      appName: 'Catatan Pintar',
      visitorId: 'vis-1',
      visitorName: 'Rina',
      deviceLabel: 'Chrome · Desktop',
      locationLabel: 'Surabaya, Jawa Timur, Indonesia',
      openedAtMs: 1700001000000,
    },
  ]);
  assert.equal(summaries[0].locationLabel, 'Surabaya, Jawa Timur, Indonesia');
});
