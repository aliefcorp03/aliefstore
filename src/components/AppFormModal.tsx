import React, { useEffect, useState } from 'react';
import { Check, Lock, Save, Unlock, X } from 'lucide-react';
import {
  ACCENT_TONES,
  APP_CATEGORIES,
  ICON_PRESETS,
  type AccentTone,
  type AppCard,
  type AppCardInput,
  type AppCategory,
  type IconPreset,
} from '../types/app';
import { validateAppInput } from '../utils/analytics';
import { AppArtwork } from './AppArtwork';

interface AppFormModalProps {
  open: boolean;
  editingApp: AppCard | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: AppCardInput) => Promise<void>;
}

const DEFAULT_INPUT: AppCardInput = {
  name: '',
  shortDescription: '',
  fullDescription: '',
  category: 'Produktivitas',
  developer: '',
  targetUrl: 'https://',
  iconPreset: 'productivity',
  customIconUrl: '',
  accentTone: 'teal',
  version: '1.0.0',
  platform: 'Web App',
  rating: 4.8,
  features: [],
  pricingType: 'free',
  priceLabel: 'Gratis',
  paymentMethods: '',
  paymentInstructions: '',
  paymentContact: '',
  isPublished: true,
  isFeatured: false,
};

const ICON_PRESET_LABELS: Record<IconPreset, string> = {
  productivity: '3D Produktivitas',
  finance: '3D Keuangan',
  creative: '3D Kreatif',
  education: 'Edukasi',
  utility: 'Utilitas',
  entertainment: 'Eksplorasi',
  rocket: 'Roket / Rilis',
  gamepad: 'Game',
  music: 'Musik / Audio',
  camera: 'Kamera / Foto',
  code: 'Kode / Dev',
  shopping: 'Toko / Belanja',
  shield: 'Keamanan',
  sparkles: 'AI / Spesial',
  globe: 'Web / Global',
  custom: 'URL Kustom',
};

const TONE_LABELS: Record<AccentTone, string> = {
  teal: 'Teal Lembut',
  slate: 'Abu Slate',
  ice: 'Biru Es',
  lavender: 'Lavender',
  mint: 'Hijau Mint',
  peach: 'Persik Hangat',
  amber: 'Kuning Madu',
  rose: 'Mawar Pastel',
  sky: 'Biru Langit',
  coral: 'Koral Cerah',
};

const TONE_CARD_CLASS: Record<AccentTone, string> = {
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

export function AppFormModal({
  open,
  editingApp,
  saving,
  onClose,
  onSubmit,
}: AppFormModalProps) {
  const [form, setForm] = useState<AppCardInput>(DEFAULT_INPUT);
  const [featuresText, setFeaturesText] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof AppCardInput, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    setErrors({});
    if (editingApp) {
      setForm({
        name: editingApp.name,
        shortDescription: editingApp.shortDescription,
        fullDescription: editingApp.fullDescription,
        category: editingApp.category,
        developer: editingApp.developer,
        targetUrl: editingApp.targetUrl,
        iconPreset: editingApp.iconPreset,
        customIconUrl: editingApp.customIconUrl,
        accentTone: editingApp.accentTone,
        version: editingApp.version,
        platform: editingApp.platform,
        rating: editingApp.rating,
        features: editingApp.features,
        pricingType: editingApp.pricingType ?? 'free',
        priceLabel: editingApp.priceLabel ?? '',
        paymentMethods: editingApp.paymentMethods ?? '',
        paymentInstructions: editingApp.paymentInstructions ?? '',
        paymentContact: editingApp.paymentContact ?? '',
        isPublished: editingApp.isPublished,
        isFeatured: editingApp.isFeatured,
      });
      setFeaturesText(editingApp.features.join('\n'));
    } else {
      setForm(DEFAULT_INPUT);
      setFeaturesText('');
    }
  }, [open, editingApp]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const parsedFeatures = featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const candidate: AppCardInput = {
      ...form,
      features: parsedFeatures,
    };

    const validation = validateAppInput(candidate);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    try {
      await onSubmit(candidate);
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Gagal menyimpan kartu aplikasi.'
      );
    }
  };

  const previewToneClass = TONE_CARD_CLASS[form.accentTone] ?? 'clay-card-slate';
  const previewIsPaid = form.pricingType === 'paid';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102030]/60 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-form-modal-title"
    >
      <div className="clay-panel w-full max-w-2xl rounded-[28px] p-6 sm:p-7 max-h-[92vh] overflow-y-auto my-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1c3245]/12">
          <div>
            <h2
              id="app-form-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#142534]"
            >
              {editingApp ? 'Edit Kartu Aplikasi' : 'Tambah Kartu Aplikasi Baru'}
            </h2>
            <p className="text-xs text-[#3b5266] mt-0.5">
              Kartu yang dipublikasikan langsung tampil di katalog pengunjung secara real-time.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir aplikasi"
            className="w-9 h-9 rounded-xl bg-[#24384e]/12 hover:bg-[#24384e]/20 text-[#182c3e] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="app-name"
                className="block text-xs font-bold text-[#1d3245] mb-1.5"
              >
                Nama Aplikasi *
              </label>
              <input
                id="app-name"
                type="text"
                maxLength={80}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Contoh: Catatan Pintar"
                className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
              />
              {errors.name && (
                <p className="mt-1 text-xs font-medium text-[#a32121]">{errors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="app-developer"
                className="block text-xs font-bold text-[#1d3245] mb-1.5"
              >
                Pengembang / Penerbit *
              </label>
              <input
                id="app-developer"
                type="text"
                maxLength={80}
                value={form.developer}
                onChange={(e) => setForm({ ...form, developer: e.target.value })}
                placeholder="Contoh: Alief Production"
                className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
              />
              {errors.developer && (
                <p className="mt-1 text-xs font-medium text-[#a32121]">{errors.developer}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="app-url"
                className="block text-xs font-bold text-[#1d3245] mb-1.5"
              >
                URL Tujuan Aplikasi (Dibuka saat klik tombol Buka) *
              </label>
              <input
                id="app-url"
                type="url"
                maxLength={500}
                value={form.targetUrl}
                onChange={(e) => setForm({ ...form, targetUrl: e.target.value })}
                placeholder="https://aplikasi-kamu.com"
                className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
              />
              {errors.targetUrl && (
                <p className="mt-1 text-xs font-medium text-[#a32121]">{errors.targetUrl}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="app-category"
                className="block text-xs font-bold text-[#1d3245] mb-1.5"
              >
                Kategori
              </label>
              <select
                id="app-category"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as AppCategory })
                }
                className="clay-input w-full rounded-xl px-3 py-2.5 text-sm text-[#142534] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
              >
                {APP_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Visual Preview + Icon & Card Color Pickers */}
          <div className="rounded-2xl bg-[#c9d8e2]/65 p-4 space-y-4 border border-[#1c3245]/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#142636]">
                  Tampilan Kartu & Gaya Ikon
                </p>
                <p className="text-[11px] text-[#3a5266]">
                  Pilih dari {ICON_PRESETS.length} gaya ikon dan {ACCENT_TONES.length} variasi warna kartu.
                </p>
              </div>
              <span className="text-[11px] font-semibold text-[#1d3a4a] bg-white/45 px-2.5 py-1 rounded-lg self-start sm:self-auto">
                {ICON_PRESET_LABELS[form.iconPreset]} · {TONE_LABELS[form.accentTone]}
              </span>
            </div>

            {/* Live Preview Card Strip */}
            <div
              className={`${previewToneClass} rounded-[20px] p-4 transition-all`}
              aria-label="Pratinjau warna kartu dan ikon aplikasi"
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                {previewIsPaid ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-bold bg-[#24384e] text-[#f7dca1]">
                    <Lock className="w-3 h-3" />
                    <span>Berbayar (Paid)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-bold bg-[#185a4a]/16 text-[#114237]">
                    <Unlock className="w-3 h-3" />
                    <span>Gratis (Free)</span>
                  </span>
                )}
                <span className="text-[11px] font-bold font-mono-num text-[#192f42]">
                  {previewIsPaid ? form.priceLabel.trim() || 'Rp ...' : 'Akses Sepuasnya'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <AppArtwork
                  name={form.name.trim() || 'Pratinjau Aplikasi'}
                  iconPreset={form.iconPreset}
                  customIconUrl={form.customIconUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-bold text-[#142534] truncate">
                    {form.name.trim() || 'Nama Aplikasi Anda'}
                  </p>
                  <p className="text-xs font-medium text-[#2c4357] truncate">
                    {form.category} · {form.developer.trim() || 'Alief Production'}
                  </p>
                  <p className="mt-1 text-xs text-[#24394b] truncate">
                    {form.shortDescription.trim() ||
                      'Ringkasan aplikasi akan tampil di sini.'}
                  </p>
                </div>
              </div>
            </div>

            {/* 16 Icon Style Picker */}
            <div>
              <span className="block text-xs font-bold text-[#1d3245] mb-2">
                Pilih Gaya Ikon
              </span>
              <div
                role="radiogroup"
                aria-label="Pilih gaya ikon aplikasi"
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                {ICON_PRESETS.map((preset) => {
                  const selected = form.iconPreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setForm({ ...form, iconPreset: preset })}
                      className={`flex items-center gap-2 p-2 rounded-xl text-left transition-all cursor-pointer border ${
                        selected
                          ? 'bg-white/75 border-[#2d6d7c] ring-2 ring-[#2d6d7c]/35 shadow-sm'
                          : 'bg-white/35 border-[#1c3245]/10 hover:bg-white/60'
                      }`}
                    >
                      <AppArtwork
                        name={ICON_PRESET_LABELS[preset]}
                        iconPreset={preset}
                        customIconUrl={preset === 'custom' ? form.customIconUrl : undefined}
                        size="sm"
                      />
                      <span className="text-[11.5px] font-bold text-[#142534] leading-tight line-clamp-2">
                        {ICON_PRESET_LABELS[preset]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 10 Card Color Tone Picker */}
            <div>
              <span className="block text-xs font-bold text-[#1d3245] mb-2">
                Pilih Warna Kartu
              </span>
              <div
                role="radiogroup"
                aria-label="Pilih warna kartu aplikasi"
                className="grid grid-cols-2 sm:grid-cols-5 gap-2"
              >
                {ACCENT_TONES.map((tone) => {
                  const selected = form.accentTone === tone;
                  return (
                    <button
                      key={tone}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setForm({ ...form, accentTone: tone })}
                      className={`${TONE_CARD_CLASS[tone]} relative flex items-center justify-between gap-1.5 px-2.5 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                        selected
                          ? 'ring-2 ring-[#162d3f] ring-offset-1 ring-offset-[#c9d8e2] scale-[1.02]'
                          : 'opacity-90 hover:opacity-100'
                      }`}
                    >
                      <span className="text-[11px] font-bold text-[#122433] leading-tight truncate">
                        {TONE_LABELS[tone]}
                      </span>
                      {selected && (
                        <span className="w-4 h-4 rounded-full bg-[#162d3f] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {form.iconPreset === 'custom' && (
              <div>
                <label
                  htmlFor="app-custom-icon"
                  className="block text-xs font-bold text-[#1d3245] mb-1.5"
                >
                  URL Ikon Kustom *
                </label>
                <input
                  id="app-custom-icon"
                  type="url"
                  maxLength={500}
                  value={form.customIconUrl}
                  onChange={(e) => setForm({ ...form, customIconUrl: e.target.value })}
                  placeholder="https://.../icon.png"
                  className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#142534] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                />
                {errors.customIconUrl && (
                  <p className="mt-1 text-xs font-medium text-[#a32121]">
                    {errors.customIconUrl}
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="app-short-desc"
              className="block text-xs font-bold text-[#1d3245] mb-1.5"
            >
              Ringkasan Singkat (Tampil di Kartu) *
            </label>
            <input
              id="app-short-desc"
              type="text"
              maxLength={180}
              value={form.shortDescription}
              onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
              placeholder="Ringkasan 1-2 kalimat manfaat utama aplikasi..."
              className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
            />
            {errors.shortDescription && (
              <p className="mt-1 text-xs font-medium text-[#a32121]">
                {errors.shortDescription}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="app-full-desc"
              className="block text-xs font-bold text-[#1d3245] mb-1.5"
            >
              Penjelasan Lengkap (Halaman Detail Play Store) *
            </label>
            <textarea
              id="app-full-desc"
              rows={4}
              maxLength={2000}
              value={form.fullDescription}
              onChange={(e) => setForm({ ...form, fullDescription: e.target.value })}
              placeholder="Jelaskan cara kerja, kegunaan, dan keunggulan aplikasi secara lengkap..."
              className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
            />
            {errors.fullDescription && (
              <p className="mt-1 text-xs font-medium text-[#a32121]">
                {errors.fullDescription}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="app-version"
                className="block text-xs font-bold text-[#1d3245] mb-1.5"
              >
                Versi *
              </label>
              <input
                id="app-version"
                type="text"
                maxLength={24}
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#142534] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
              />
              {errors.version && (
                <p className="mt-1 text-xs font-medium text-[#a32121]">{errors.version}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="app-platform"
                className="block text-xs font-bold text-[#1d3245] mb-1.5"
              >
                Platform *
              </label>
              <input
                id="app-platform"
                type="text"
                maxLength={40}
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
                className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#142534] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
              />
              {errors.platform && (
                <p className="mt-1 text-xs font-medium text-[#a32121]">{errors.platform}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="app-rating"
                className="block text-xs font-bold text-[#1d3245] mb-1.5"
              >
                Rating (1.0 - 5.0)
              </label>
              <input
                id="app-rating"
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={form.rating}
                onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
                className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#142534] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
              />
              {errors.rating && (
                <p className="mt-1 text-xs font-medium text-[#a32121]">{errors.rating}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="app-features"
              className="block text-xs font-bold text-[#1d3245] mb-1.5"
            >
              Fitur Unggulan (Satu fitur per baris, maks. 8 baris)
            </label>
            <textarea
              id="app-features"
              rows={3}
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
              placeholder={'Sinkronisasi otomatis\nTampilan ringan di semua perangkat'}
              className="clay-input w-full rounded-xl px-3.5 py-2.5 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
            />
            {errors.features && (
              <p className="mt-1 text-xs font-medium text-[#a32121]">{errors.features}</p>
            )}
          </div>

          {/* Jenis Akses: Gratis (Free) vs Berbayar (Paid) */}
          <div className="rounded-2xl bg-[#c9d8e2]/65 p-4 space-y-3.5 border border-[#1c3245]/10">
            <div>
              <p className="text-xs font-bold text-[#142636]">
                Jenis Aplikasi (Gratis atau Berbayar) *
              </p>
              <p className="text-[11.5px] text-[#3a5266] mt-0.5">
                Aplikasi Gratis bisa dibuka sepuasnya. Aplikasi Berbayar terkunci sampai Admin memberi akses setelah pembayaran.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    pricingType: 'free',
                    priceLabel: 'Gratis',
                  })
                }
                aria-pressed={form.pricingType === 'free'}
                className={`px-4 py-2.5 rounded-xl text-left text-xs font-bold border transition-all cursor-pointer ${
                  form.pricingType === 'free'
                    ? 'bg-[#1a5d4c] text-white border-[#1a5d4c] shadow-sm'
                    : 'bg-white/40 text-[#1b3144] border-[#1c3245]/15 hover:bg-white/60'
                }`}
              >
                <span className="block">Gratis (Free)</span>
                <span
                  className={`block text-[11px] font-normal mt-0.5 ${
                    form.pricingType === 'free' ? 'text-[#c9f2e6]' : 'text-[#3e576b]'
                  }`}
                >
                  Langsung diakses sepuasnya tanpa bayar
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    pricingType: 'paid',
                    priceLabel:
                      form.priceLabel === 'Gratis' ? '' : form.priceLabel,
                  })
                }
                aria-pressed={form.pricingType === 'paid'}
                className={`px-4 py-2.5 rounded-xl text-left text-xs font-bold border transition-all cursor-pointer ${
                  form.pricingType === 'paid'
                    ? 'bg-[#24384e] text-[#f8db9b] border-[#24384e] shadow-sm'
                    : 'bg-white/40 text-[#1b3144] border-[#1c3245]/15 hover:bg-white/60'
                }`}
              >
                <span className="block">Berbayar (Paid)</span>
                <span
                  className={`block text-[11px] font-normal mt-0.5 ${
                    form.pricingType === 'paid' ? 'text-[#d3e2ec]' : 'text-[#3e576b]'
                  }`}
                >
                  Terkunci hingga pembayaran disetujui Admin
                </span>
              </button>
            </div>

            {form.pricingType === 'paid' && (
              <div className="space-y-3 pt-2 border-t border-[#1c3245]/10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="app-price-label"
                      className="block text-xs font-bold text-[#1d3245] mb-1"
                    >
                      Harga Aplikasi *
                    </label>
                    <input
                      id="app-price-label"
                      type="text"
                      maxLength={40}
                      value={form.priceLabel}
                      onChange={(e) =>
                        setForm({ ...form, priceLabel: e.target.value })
                      }
                      placeholder="Contoh: Rp 49.000"
                      className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                    />
                    {errors.priceLabel && (
                      <p className="mt-1 text-xs font-medium text-[#a32121]">
                        {errors.priceLabel}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="app-payment-contact"
                      className="block text-xs font-bold text-[#1d3245] mb-1"
                    >
                      Kontak Konfirmasi (WA / Email / Link)
                    </label>
                    <input
                      id="app-payment-contact"
                      type="text"
                      maxLength={200}
                      value={form.paymentContact}
                      onChange={(e) =>
                        setForm({ ...form, paymentContact: e.target.value })
                      }
                      placeholder="https://wa.me/628... atau email@..."
                      className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                    />
                    {errors.paymentContact && (
                      <p className="mt-1 text-xs font-medium text-[#a32121]">
                        {errors.paymentContact}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="app-payment-methods"
                    className="block text-xs font-bold text-[#1d3245] mb-1"
                  >
                    Metode Pembayaran *
                  </label>
                  <input
                    id="app-payment-methods"
                    type="text"
                    maxLength={300}
                    value={form.paymentMethods}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethods: e.target.value })
                    }
                    placeholder="Contoh: QRIS · Transfer BCA 12345678 a.n. Alief · DANA · GoPay"
                    className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                  />
                  {errors.paymentMethods && (
                    <p className="mt-1 text-xs font-medium text-[#a32121]">
                      {errors.paymentMethods}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="app-payment-instructions"
                    className="block text-xs font-bold text-[#1d3245] mb-1"
                  >
                    Penjelasan & Cara Pembayaran *
                  </label>
                  <textarea
                    id="app-payment-instructions"
                    rows={3}
                    maxLength={1000}
                    value={form.paymentInstructions}
                    onChange={(e) =>
                      setForm({ ...form, paymentInstructions: e.target.value })
                    }
                    placeholder="Jelaskan langkah transfer, nomor rekening/QRIS, dan cara konfirmasi agar Admin mengaktifkan akses..."
                    className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                  />
                  {errors.paymentInstructions && (
                    <p className="mt-1 text-xs font-medium text-[#a32121]">
                      {errors.paymentInstructions}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#182c3e] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="w-4 h-4 accent-[#2d6d7c] rounded"
              />
              <span>Publikasikan di Katalog</span>
            </label>

            <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#182c3e] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                className="w-4 h-4 accent-[#2d6d7c] rounded"
              />
              <span>Tandai Unggulan</span>
            </label>
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl bg-[#b93838]/15 border border-[#b93838]/30 px-4 py-3 text-xs font-semibold text-[#7c1919]"
            >
              {submitError}
            </div>
          )}

          <div className="pt-4 border-t border-[#1c3245]/12 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl bg-[#24384e]/12 hover:bg-[#24384e]/20 text-sm font-semibold text-[#192e41] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="clay-btn-teal inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : editingApp ? 'Simpan Perubahan' : 'Simpan Aplikasi'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
