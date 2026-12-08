import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  KeyRound,
  Layers,
  Lock,
  MessageCircle,
  MessageSquare,
  Send,
  ShieldCheck,
  Star,
  TrendingUp,
  Unlock,
  Users,
} from 'lucide-react';
import type {
  AccessRequestInput,
  AppCard,
  AppReview,
  AppReviewInput,
} from '../types/app';
import {
  computeReviewStats,
  formatDateTimeId,
  formatNumberId,
  validateAccessRequestInput,
  validateAppReviewInput,
} from '../utils/analytics';
import { AppArtwork } from './AppArtwork';

interface AppDetailViewProps {
  app: AppCard;
  visitorId: string;
  visitorName: string;
  myOpensForThisApp: number;
  isRecordingOpen: boolean;
  isUnlocked: boolean;
  isAdminAuthorized: boolean;
  hasPendingPaymentRequest: boolean;
  reviews: AppReview[];
  onBack: () => void;
  onLaunchApp: (app: AppCard) => Promise<void>;
  onSubmitPaymentRequest: (app: AppCard, input: AccessRequestInput) => Promise<void>;
  onRedeemAccessCode: (app: AppCard, code: string) => Promise<boolean>;
  onSubmitReview: (app: AppCard, input: AppReviewInput) => Promise<void>;
}

const STAR_RATING_LABELS: Record<number, string> = {
  1: '1/5 · Kurang',
  2: '2/5 · Cukup',
  3: '3/5 · Bagus',
  4: '4/5 · Sangat Bagus',
  5: '5/5 · Luar Biasa!',
};

export function AppDetailView({
  app,
  visitorId,
  visitorName,
  myOpensForThisApp,
  isRecordingOpen,
  isUnlocked,
  isAdminAuthorized,
  hasPendingPaymentRequest,
  reviews,
  onBack,
  onLaunchApp,
  onSubmitPaymentRequest,
  onRedeemAccessCode,
  onSubmitReview,
}: AppDetailViewProps) {
  const [launchedOnce, setLaunchedOnce] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Payment confirmation form state
  const [buyerName, setBuyerName] = useState(
    visitorName && visitorName !== 'Pengunjung' ? visitorName : ''
  );
  const [buyerContact, setBuyerContact] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [formErrors, setFormErrors] = useState<
    Partial<Record<keyof AccessRequestInput, string>>
  >({});
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);

  // Cross-device access code state
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [checkingCode, setCheckingCode] = useState(false);
  const [codeMessage, setCodeMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Rating & Comment form state
  const [reviewerName, setReviewerName] = useState(
    visitorName && visitorName !== 'Pengunjung' ? visitorName : ''
  );
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewErrors, setReviewErrors] = useState<
    Partial<Record<keyof AppReviewInput, string>>
  >({});
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSubmitError, setReviewSubmitError] = useState<string | null>(null);
  const [reviewSubmitSuccess, setReviewSubmitSuccess] = useState(false);
  const [starFilter, setStarFilter] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);

  const reviewStats = useMemo(
    () => computeReviewStats(reviews, app.rating),
    [reviews, app.rating]
  );

  const filteredReviews = useMemo(() => {
    if (starFilter === 0) return reviews;
    return reviews.filter((r) => Math.round(r.rating) === starFilter);
  }, [reviews, starFilter]);

  const isPaid = app.pricingType === 'paid';
  const canOpen = !isPaid || isUnlocked;

  const handleOpenClick = () => {
    if (!canOpen) return;
    setLaunchedOnce(true);
    void onLaunchApp(app);
  };

  const handleCopyVisitorId = async () => {
    try {
      await navigator.clipboard.writeText(visitorId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const handlePaymentRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const candidate: AccessRequestInput = {
      buyerName,
      buyerContact,
      paymentMethod,
      paymentNote,
    };
    const validation = validateAccessRequestInput(candidate);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});
    setSubmittingRequest(true);
    try {
      await onSubmitPaymentRequest(app, candidate);
      setJustSubmitted(true);
      setPaymentNote('');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim konfirmasi pembayaran. Silakan coba lagi.'
      );
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeMessage(null);
    const cleaned = accessCodeInput.trim();
    if (cleaned.length < 4) {
      setCodeMessage({
        type: 'error',
        text: 'Masukkan kode akses yang valid dari Admin (minimal 4 karakter).',
      });
      return;
    }
    setCheckingCode(true);
    try {
      const ok = await onRedeemAccessCode(app, cleaned);
      if (ok) {
        setCodeMessage({
          type: 'success',
          text: 'Kode akses valid! Aplikasi berbayar kini terbuka untuk Anda.',
        });
        setAccessCodeInput('');
      } else {
        setCodeMessage({
          type: 'error',
          text: 'Kode akses tidak ditemukan atau tidak aktif untuk aplikasi ini.',
        });
      }
    } catch {
      setCodeMessage({
        type: 'error',
        text: 'Gagal memverifikasi kode akses. Coba beberapa saat lagi.',
      });
    } finally {
      setCheckingCode(false);
    }
  };

  const scrollToPaymentPanel = () => {
    const el = document.getElementById('payment-access-panel');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const scrollToReviewsSection = () => {
    const el = document.getElementById('reviews-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewSubmitError(null);
    setReviewSubmitSuccess(false);

    const candidate: AppReviewInput = {
      reviewerName,
      rating: reviewRating,
      comment: reviewComment,
    };

    const validation = validateAppReviewInput(candidate);
    if (!validation.valid) {
      setReviewErrors(validation.errors);
      return;
    }

    setReviewErrors({});
    setSubmittingReview(true);
    try {
      await onSubmitReview(app, candidate);
      setReviewComment('');
      setReviewRating(5);
      setStarFilter(0);
      setReviewSubmitSuccess(true);
    } catch (err) {
      setReviewSubmitError(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim penilaian dan komentar. Silakan coba lagi.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const contactIsUrl = /^https?:\/\//i.test(app.paymentContact.trim());

  return (
    <div className="flex-1 min-w-0 flex flex-col gap-5">
      {/* Top navigation back bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="clay-panel inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold text-[#182d3f] hover:brightness-105 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24384e]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog</span>
        </button>

        <span className="text-xs font-medium text-[#2c4356] hidden sm:inline">
          Katalog Aplikasi / {app.category} / {app.name}
        </span>
      </div>

      {/* Play Store Header Section */}
      <section className="clay-hero rounded-[28px] p-6 sm:p-8 text-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5">
            <AppArtwork
              name={app.name}
              iconPreset={app.iconPreset}
              customIconUrl={app.customIconUrl}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                {isPaid ? (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                      isUnlocked
                        ? 'bg-[#2a7f6b] text-white'
                        : 'bg-[#f4c973]/20 text-[#f8db9b] border border-[#f8db9b]/35'
                    }`}
                  >
                    {isUnlocked ? (
                      <Unlock className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isUnlocked
                        ? isAdminAuthorized
                          ? `Berbayar (${app.priceLabel}) · Akses Admin`
                          : `Berbayar (${app.priceLabel}) · Akses Aktif`
                        : `Berbayar (Paid) · ${app.priceLabel}`}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#4ea898]/25 text-[#c7f5ec] border border-[#8ce0d0]/30">
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Gratis (Free) · Akses Sepuasnya</span>
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-[32px] font-bold tracking-tight text-white leading-tight text-balance">
                {app.name}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-[#b9cedd] font-medium">
                <span>{app.developer}</span>
                <span aria-hidden="true">·</span>
                <span>{app.category}</span>
                <span aria-hidden="true">·</span>
                <span>{app.platform}</span>
              </div>
              <p className="mt-2 text-sm text-[#d4e3ee] max-w-[56ch] leading-relaxed">
                {app.shortDescription}
              </p>
            </div>
          </div>

          {/* Primary Play Store CTA: Open directly if Free or Unlocked; Locked Payment Action if Paid & Locked */}
          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            {canOpen ? (
              <a
                href={app.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenClick}
                aria-label={`Buka aplikasi ${app.name} di tab baru`}
                className="clay-btn-teal inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full font-display text-base font-bold tracking-wide whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#8ebfc3]"
              >
                <span>{isRecordingOpen ? 'Membuka...' : 'Buka Aplikasi'}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            ) : (
              <button
                type="button"
                onClick={scrollToPaymentPanel}
                aria-label={`Aplikasi ${app.name} terkunci, lihat cara pembayaran`}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full font-display text-sm sm:text-base font-bold tracking-wide whitespace-nowrap bg-gradient-to-b from-[#d8ad56] to-[#b58732] text-[#17222c] shadow-[0_10px_20px_-6px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.55)] hover:brightness-105 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#f2cf84]"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>Terkunci · Lihat Pembayaran</span>
              </button>
            )}
            <span className="text-xs text-[#9fb9cb] text-center sm:text-right font-mono-num">
              {canOpen
                ? isPaid
                  ? `Versi ${app.version} · Akses berbayar aktif`
                  : `Versi ${app.version} · Gratis diakses sepuasnya`
                : `Versi ${app.version} · ${app.priceLabel} (Perlu akses Admin)`}
            </span>
          </div>
        </div>

        {/* Play Store Real-Time Metric Strip */}
        <div className="mt-7 pt-6 border-t border-white/12 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white/7 px-4 py-3.5 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#4b909e]/35 text-[#cdeef3] flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p
                data-testid="detail-open-count"
                className="font-display text-2xl font-bold font-mono-num text-white leading-none"
              >
                {formatNumberId(app.openCount)}
              </p>
              <p className="mt-1 text-xs text-[#a9c2d4]">Total kali dibuka (Real-Time)</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white/7 px-4 py-3.5 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#8f93bc]/35 text-[#e4e6fa] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p
                data-testid="detail-unique-visitors"
                className="font-display text-2xl font-bold font-mono-num text-white leading-none"
              >
                {formatNumberId(app.uniqueVisitors)}
              </p>
              <p className="mt-1 text-xs text-[#a9c2d4]">Pengguna unik</p>
            </div>
          </div>

          <button
            type="button"
            onClick={scrollToReviewsSection}
            className="rounded-2xl bg-white/7 hover:bg-white/12 px-4 py-3.5 flex items-center gap-3.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8ebfc3]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#d6c289]/25 text-[#f6e3ae] flex items-center justify-center shrink-0">
              <Star className="w-5 h-5 fill-current" />
            </div>
            <div>
              <p
                data-testid="detail-average-rating"
                className="font-display text-2xl font-bold font-mono-num text-white leading-none"
              >
                {reviewStats.averageRating.toFixed(1)} / 5.0
              </p>
              <p className="mt-1 text-xs text-[#a9c2d4]">
                {reviewStats.hasUserReviews
                  ? `${formatNumberId(reviewStats.totalReviews)} ulasan · Kamu ${formatNumberId(myOpensForThisApp)}×`
                  : `Belum ada ulasan · Kamu ${formatNumberId(myOpensForThisApp)}×`}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Launch Confirmation Banner after clicking Buka */}
      {launchedOnce && canOpen && (
        <div
          role="status"
          className="clay-card-teal rounded-[22px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[#122a33]"
        >
          <div className="flex items-start sm:items-center gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0 text-[#14434d]" />
            <div className="text-sm">
              <p className="font-bold">
                Aplikasi dibuka oleh {visitorName} & statistik diperbarui real-time.
              </p>
              <p className="text-xs text-[#1f4550] mt-0.5 break-all">
                Tujuan: {app.targetUrl}
              </p>
            </div>
          </div>
          <a
            href={app.targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#103640] underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Buka ulang tautan
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* PAID ACCESS & PAYMENT EXPLANATION PANEL (Shown prominently when Paid & Locked) */}
      {isPaid && !canOpen && (
        <section
          id="payment-access-panel"
          className="clay-panel rounded-[26px] p-6 sm:p-7 border border-[#24384e]/15"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#1c3245]/12">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#24384e] text-[#f5d284] flex items-center justify-center shrink-0 shadow-[0_8px_16px_-4px_rgba(18,32,46,0.4)]">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-[#142636]">
                  Informasi Pembayaran & Aktivasi Akses
                </h2>
                <p className="text-sm text-[#385064] mt-0.5">
                  Aplikasi ini berbayar. Akses tombol <strong>Buka Aplikasi</strong> akan terbuka otomatis setelah pembayaran Anda diverifikasi oleh Admin.
                </p>
              </div>
            </div>
            <div className="px-4 py-2 rounded-2xl bg-[#24384e] text-[#f8db9b] font-display text-lg font-bold whitespace-nowrap self-start sm:self-center">
              {app.priceLabel}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column: Payment Methods, Instructions, Contact & Visitor ID */}
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#c9d8e2]/65 p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#2d485d]">
                    Metode Pembayaran Tersedia
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-[#132636]">
                    {app.paymentMethods || 'Hubungi Admin untuk metode pembayaran yang tersedia.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#1c3245]/10">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#2d485d]">
                    Penjelasan & Cara Pembayaran
                  </h3>
                  <p className="mt-1.5 text-sm text-[#203648] leading-relaxed whitespace-pre-line">
                    {app.paymentInstructions ||
                      'Lakukan pembayaran sesuai nominal di atas, lalu kirim konfirmasi melalui formulir di samping agar Admin dapat mengaktifkan akses Anda.'}
                  </p>
                </div>

                {app.paymentContact && (
                  <div className="pt-3 border-t border-[#1c3245]/10">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#2d485d] inline-flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5" />
                      Kontak Konfirmasi Pembayaran
                    </h3>
                    <div className="mt-1.5">
                      {contactIsUrl ? (
                        <a
                          href={app.paymentContact}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1d5e6e] underline underline-offset-4 break-all"
                        >
                          <span>{app.paymentContact}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ) : (
                        <p className="text-sm font-semibold text-[#142737] break-words">
                          {app.paymentContact}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Visitor ID Copy Box */}
              <div className="rounded-2xl bg-[#24384e]/8 border border-[#24384e]/12 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#2b4459]">
                      ID Perangkat / Pengunjung Anda
                    </p>
                    <p className="mt-0.5 text-xs font-mono font-bold text-[#142534] truncate">
                      {visitorId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyVisitorId()}
                    className="px-3 py-1.5 rounded-xl bg-[#24384e] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedId ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin ID</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-2 text-[11.5px] text-[#3a5266] leading-snug">
                  ID ini otomatis disertakan saat Anda mengirim konfirmasi agar Admin dapat membuka akses langsung di browser ini.
                </p>
              </div>

              {/* Cross-device Access Code Unlock Box */}
              <form
                onSubmit={handleCodeSubmit}
                className="rounded-2xl bg-[#c9d8e2]/55 p-4 space-y-2.5"
              >
                <label
                  htmlFor="unlock-access-code"
                  className="text-xs font-bold text-[#1b3144] inline-flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#2d6d7c]" />
                  <span>Sudah punya Kode Akses dari Admin?</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="unlock-access-code"
                    type="text"
                    value={accessCodeInput}
                    onChange={(e) => setAccessCodeInput(e.target.value)}
                    placeholder="Contoh: ALIEF-7K9M2P"
                    maxLength={32}
                    className="clay-input flex-1 rounded-xl px-3.5 py-2 text-xs font-mono uppercase text-[#142534] placeholder:text-[#556d80] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                  />
                  <button
                    type="submit"
                    disabled={checkingCode}
                    className="clay-btn-teal px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {checkingCode ? 'Cek...' : 'Buka Akses'}
                  </button>
                </div>
                {codeMessage && (
                  <p
                    role="status"
                    className={`text-xs font-semibold ${
                      codeMessage.type === 'success'
                        ? 'text-[#145e49]'
                        : 'text-[#9e2121]'
                    }`}
                  >
                    {codeMessage.text}
                  </p>
                )}
              </form>
            </div>

            {/* Right Column: Payment Confirmation Form */}
            <div className="rounded-2xl bg-[#dce7ee]/75 p-5 border border-white/50">
              <h3 className="font-display text-base font-bold text-[#142636]">
                Kirim Konfirmasi Pembayaran
              </h3>
              <p className="mt-1 text-xs text-[#3b5368]">
                Setelah membayar, isi form ini agar Admin dapat segera memverifikasi dan memberikan akses aplikasi.
              </p>

              {(hasPendingPaymentRequest || justSubmitted) && (
                <div
                  role="status"
                  className="mt-3.5 rounded-xl bg-[#24384e] text-[#eaf4fa] px-4 py-3 flex items-start gap-2.5 text-xs"
                >
                  <Clock className="w-4 h-4 text-[#f5d284] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      Konfirmasi pembayaran terkirim — Menunggu verifikasi Admin
                    </p>
                    <p className="text-[#bcd1df] mt-0.5 leading-snug">
                      Halaman ini otomatis memantau status secara real-time. Begitu Admin menyetujui, tombol Buka Aplikasi langsung aktif.
                    </p>
                  </div>
                </div>
              )}

              <form
                onSubmit={handlePaymentRequestSubmit}
                className="mt-4 space-y-3.5"
                noValidate
              >
                <div>
                  <label
                    htmlFor="buyer-name"
                    className="block text-xs font-bold text-[#1d3245] mb-1"
                  >
                    Nama Pembeli / Pengirim *
                  </label>
                  <input
                    id="buyer-name"
                    type="text"
                    maxLength={80}
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                  />
                  {formErrors.buyerName && (
                    <p className="mt-1 text-xs font-medium text-[#a32121]">
                      {formErrors.buyerName}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="buyer-contact"
                      className="block text-xs font-bold text-[#1d3245] mb-1"
                    >
                      WhatsApp / Email *
                    </label>
                    <input
                      id="buyer-contact"
                      type="text"
                      maxLength={120}
                      value={buyerContact}
                      onChange={(e) => setBuyerContact(e.target.value)}
                      placeholder="0812xxxx / email@..."
                      className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                    />
                    {formErrors.buyerContact && (
                      <p className="mt-1 text-xs font-medium text-[#a32121]">
                        {formErrors.buyerContact}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="buyer-method"
                      className="block text-xs font-bold text-[#1d3245] mb-1"
                    >
                      Metode Pembayaran *
                    </label>
                    <input
                      id="buyer-method"
                      type="text"
                      maxLength={80}
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      placeholder="QRIS / BCA / DANA"
                      className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                    />
                    {formErrors.paymentMethod && (
                      <p className="mt-1 text-xs font-medium text-[#a32121]">
                        {formErrors.paymentMethod}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="buyer-note"
                    className="block text-xs font-bold text-[#1d3245] mb-1"
                  >
                    Catatan / Referensi Bukti Transfer *
                  </label>
                  <textarea
                    id="buyer-note"
                    rows={3}
                    maxLength={400}
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Contoh: Sudah transfer Rp 35.000 via QRIS jam 14:20 a.n. Budi Santoso"
                    className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                  />
                  {formErrors.paymentNote && (
                    <p className="mt-1 text-xs font-medium text-[#a32121]">
                      {formErrors.paymentNote}
                    </p>
                  )}
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#b93838]/15 border border-[#b93838]/30 px-3.5 py-2.5 text-xs font-semibold text-[#7c1919]"
                  >
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingRequest}
                  className="clay-btn-teal w-full py-2.5 px-5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submittingRequest
                      ? 'Mengirim Konfirmasi...'
                      : 'Kirim Konfirmasi Pembayaran'}
                  </span>
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      {/* Unlocked Paid App Notice */}
      {isPaid && canOpen && (
        <div className="clay-card-teal rounded-[22px] px-5 py-3.5 flex items-center gap-3 text-[#112c34]">
          <ShieldCheck className="w-5 h-5 text-[#145549] shrink-0" />
          <p className="text-sm font-semibold">
            {isAdminAuthorized
              ? `Mode Admin: Anda memiliki akses penuh untuk membuka aplikasi berbayar (${app.priceLabel}) ini.`
              : `Akses aplikasi berbayar (${app.priceLabel}) Anda telah aktif. Anda dapat membuka aplikasi ini kapan saja.`}
          </p>
        </div>
      )}

      {/* Play Store Two-Column Description & Info Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Description & Highlights */}
        <div className="lg:col-span-2 clay-panel rounded-[26px] p-6 sm:p-7 flex flex-col gap-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#162939]">
              Tentang Aplikasi Ini
            </h2>
            <p className="mt-3 text-[15px] text-[#263c4f] leading-relaxed whitespace-pre-line">
              {app.fullDescription}
            </p>
          </div>

          {app.features.length > 0 && (
            <div className="pt-5 border-t border-[#1c3245]/12">
              <h3 className="font-display text-lg font-bold text-[#162939]">
                Fitur Unggulan
              </h3>
              <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {app.features.map((feat, idx) => (
                  <li
                    key={`${idx}-${feat}`}
                    className="flex items-start gap-2.5 text-sm text-[#22384a] leading-snug"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#2e6f7d] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Technical Metadata Column */}
        <aside className="clay-panel rounded-[26px] p-6 flex flex-col gap-4 h-fit">
          <h2 className="font-display text-lg font-bold text-[#162939]">
            Informasi Aplikasi
          </h2>

          <dl className="space-y-3.5 text-sm">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#1c3245]/10">
              <dt className="text-[#3d5468]">Jenis Akses</dt>
              <dd
                className={`font-bold ${
                  isPaid ? 'text-[#24384e]' : 'text-[#145e49]'
                }`}
              >
                {isPaid ? `Berbayar · ${app.priceLabel}` : 'Gratis (Sepuasnya)'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#1c3245]/10">
              <dt className="text-[#3d5468]">Kategori</dt>
              <dd className="font-semibold text-[#162939]">{app.category}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#1c3245]/10">
              <dt className="text-[#3d5468]">Pengembang</dt>
              <dd className="font-semibold text-[#162939] text-right">{app.developer}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#1c3245]/10">
              <dt className="text-[#3d5468]">Versi</dt>
              <dd className="font-semibold font-mono-num text-[#162939]">{app.version}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#1c3245]/10">
              <dt className="text-[#3d5468] inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Platform
              </dt>
              <dd className="font-semibold text-[#162939]">{app.platform}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#1c3245]/10">
              <dt className="text-[#3d5468]">Terakhir Dibuka</dt>
              <dd className="font-semibold font-mono-num text-xs text-[#162939] text-right">
                {formatDateTimeId(app.lastOpenedAtMs)}
              </dd>
            </div>
            <div className="pt-1">
              <dt className="text-[#3d5468] inline-flex items-center gap-1.5 mb-1.5">
                <Globe className="w-3.5 h-3.5" />
                Alamat Aplikasi
              </dt>
              {canOpen ? (
                <dd className="text-xs font-mono text-[#1f4358] break-all bg-[#c7d6e0]/70 rounded-xl px-3 py-2">
                  {app.targetUrl}
                </dd>
              ) : (
                <dd className="text-xs font-medium text-[#3b5266] bg-[#24384e]/10 rounded-xl px-3 py-2.5 flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0 text-[#24384e]" />
                  <span>Tersedia setelah pembayaran dikonfirmasi Admin.</span>
                </dd>
              )}
            </div>
          </dl>
        </aside>
      </div>

      {/* Ratings & User Comments Section */}
      <section
        id="reviews-section"
        data-testid="reviews-section"
        className="clay-panel rounded-[28px] p-6 sm:p-7 flex flex-col gap-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1c3245]/12">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#24384e] text-[#f6d478] flex items-center justify-center shrink-0 shadow-[0_8px_16px_-4px_rgba(18,32,46,0.38)]">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#142636]">
                Penilaian & Komentar Pengguna
              </h2>
              <p className="text-xs sm:text-sm text-[#385064]">
                Bagikan pengalaman Anda menggunakan {app.name} untuk membantu pengguna lain.
              </p>
            </div>
          </div>

          <span
            data-testid="reviews-total-badge"
            className="text-xs font-bold font-mono-num px-3.5 py-1.5 rounded-xl bg-[#24384e]/10 text-[#182e40]"
          >
            {formatNumberId(reviewStats.totalReviews)} Komentar
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Overall Score & Star Distribution */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-2xl bg-[#dce7ee]/75 border border-white/50 p-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-start sm:items-center gap-5">
              <div className="shrink-0">
                <p
                  data-testid="reviews-summary-score"
                  className="font-display text-4xl font-bold font-mono-num text-[#132534] leading-none"
                >
                  {reviewStats.averageRating.toFixed(1)}
                </p>
                <div
                  className="mt-2 flex items-center gap-1 text-[#d49617]"
                  aria-label={`Rating rata-rata ${reviewStats.averageRating.toFixed(1)} dari 5`}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        star <= Math.round(reviewStats.averageRating)
                          ? 'fill-current'
                          : 'text-[#96adbd]'
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-[#3a5266]">
                  {reviewStats.hasUserReviews
                    ? `Dari ${formatNumberId(reviewStats.totalReviews)} penilaian`
                    : 'Skor awal pengembang'}
                </p>
              </div>

              <div className="flex-1 w-full space-y-2">
                {reviewStats.distribution.map((row) => (
                  <button
                    key={row.stars}
                    type="button"
                    onClick={() =>
                      setStarFilter((prev) => (prev === row.stars ? 0 : row.stars))
                    }
                    className="w-full flex items-center gap-2.5 text-xs group cursor-pointer"
                    title={`Filter ulasan ${row.stars} bintang`}
                  >
                    <span className="w-7 text-left font-bold font-mono-num text-[#1e3447] shrink-0 inline-flex items-center gap-0.5">
                      <span>{row.stars}</span>
                      <Star className="w-3 h-3 fill-current text-[#d49617]" />
                    </span>
                    <div className="flex-1 h-2.5 rounded-full bg-[#b7cad7] overflow-hidden shadow-[inset_0_1px_2px_rgba(20,38,54,0.18)]">
                      <div
                        style={{ width: `${row.percentage}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#d49617] to-[#ebbf52] transition-all duration-300"
                      />
                    </div>
                    <span className="w-7 text-right font-mono-num font-semibold text-[#364e62] shrink-0">
                      {row.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Star Filter Strip */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter komentar berdasarkan bintang">
              <button
                type="button"
                onClick={() => setStarFilter(0)}
                aria-pressed={starFilter === 0}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  starFilter === 0
                    ? 'bg-[#24384e] text-white'
                    : 'bg-[#b7c9d6]/75 text-[#22384b] hover:bg-[#c5d5e0]'
                }`}
              >
                Semua ({reviews.length})
              </button>
              {([5, 4, 3, 2, 1] as const).map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setStarFilter((prev) => (prev === star ? 0 : star))}
                  aria-pressed={starFilter === star}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-all cursor-pointer ${
                    starFilter === star
                      ? 'bg-[#24384e] text-white'
                      : 'bg-[#b7c9d6]/75 text-[#22384b] hover:bg-[#c5d5e0]'
                  }`}
                >
                  <span>{star}</span>
                  <Star className="w-3 h-3 fill-current text-[#d49617]" />
                </button>
              ))}
            </div>
          </div>

          {/* Right: Interactive Rating & Comment Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleReviewSubmit}
              noValidate
              className="rounded-2xl bg-[#dce7ee]/75 border border-white/50 p-5 space-y-4"
            >
              <div>
                <h3 className="font-display text-base font-bold text-[#142636]">
                  Tulis Penilaian & Komentar Anda
                </h3>
                <p className="text-xs text-[#3b5368] mt-0.5">
                  Pilih jumlah bintang (1–5) dan tuliskan komentar jujur tentang aplikasi ini.
                </p>
              </div>

              {/* Interactive Star Selector */}
              <div>
                <span className="block text-xs font-bold text-[#1d3245] mb-1.5">
                  Rating Bintang *
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="inline-flex items-center gap-1.5 bg-[#c8d8e3]/75 rounded-xl px-3 py-2"
                    onMouseLeave={() => setHoverRating(0)}
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const activeScore = hoverRating || reviewRating;
                      const filled = star <= activeScore;
                      return (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverRating(star)}
                          onClick={() => setReviewRating(star)}
                          aria-label={`Beri rating ${star} bintang`}
                          aria-pressed={reviewRating === star}
                          className="p-0.5 transition-transform hover:scale-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b] rounded"
                        >
                          <Star
                            className={`w-6 h-6 transition-colors ${
                              filled
                                ? 'fill-[#e2a61e] text-[#c78b0c]'
                                : 'text-[#8ba2b3]'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs font-bold text-[#1d394b]">
                    {STAR_RATING_LABELS[hoverRating || reviewRating]}
                  </span>
                </div>
                {reviewErrors.rating && (
                  <p className="mt-1 text-xs font-medium text-[#a32121]">
                    {reviewErrors.rating}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="review-name"
                  className="block text-xs font-bold text-[#1d3245] mb-1"
                >
                  Nama Anda *
                </label>
                <input
                  id="review-name"
                  type="text"
                  maxLength={60}
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Contoh: Raka Pratama"
                  className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                />
                {reviewErrors.reviewerName && (
                  <p className="mt-1 text-xs font-medium text-[#a32121]">
                    {reviewErrors.reviewerName}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="review-comment"
                    className="block text-xs font-bold text-[#1d3245]"
                  >
                    Komentar *
                  </label>
                  <span className="text-[11px] font-mono-num text-[#4a6275]">
                    {reviewComment.length}/600
                  </span>
                </div>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={600}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Tulis ulasan, kesan penggunaan, atau saran untuk aplikasi ini..."
                  className="clay-input w-full rounded-xl px-3.5 py-2 text-sm text-[#142534] placeholder:text-[#587084] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3a7b8b]"
                />
                {reviewErrors.comment && (
                  <p className="mt-1 text-xs font-medium text-[#a32121]">
                    {reviewErrors.comment}
                  </p>
                )}
              </div>

              {reviewSubmitError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#b93838]/15 border border-[#b93838]/30 px-3.5 py-2.5 text-xs font-semibold text-[#7c1919]"
                >
                  {reviewSubmitError}
                </div>
              )}

              {reviewSubmitSuccess && (
                <div
                  role="status"
                  className="rounded-xl bg-[#185a4a]/16 border border-[#185a4a]/30 px-3.5 py-2.5 text-xs font-semibold text-[#114237] flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Terima kasih! Penilaian & komentar Anda berhasil ditambahkan.</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submittingReview}
                className="clay-btn-teal w-full sm:w-auto py-2.5 px-6 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submittingReview
                    ? 'Mengirim Komentar...'
                    : 'Kirim Penilaian & Komentar'}
                </span>
              </button>
            </form>
          </div>
        </div>

        {/* Comments Feed */}
        <div className="pt-2">
          {filteredReviews.length === 0 ? (
            <div className="rounded-2xl bg-[#c9d8e2]/45 border border-white/35 p-6 text-center">
              <p className="text-sm font-semibold text-[#233a4e]">
                {reviews.length === 0
                  ? `Belum ada ulasan untuk ${app.name}. Jadilah yang pertama memberikan penilaian!`
                  : `Belum ada komentar dengan rating ${starFilter} bintang.`}
              </p>
            </div>
          ) : (
            <ul className="space-y-3" data-testid="reviews-list">
              {filteredReviews.map((rev) => (
                <li
                  key={rev.id}
                  className="rounded-2xl bg-[#dce7ee]/70 border border-white/50 p-4 flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#24384e] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                        {rev.reviewerName.trim().charAt(0).toUpperCase() || 'P'}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#142534] truncate">
                          {rev.reviewerName}
                        </p>
                        <div className="flex items-center gap-1 mt-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-3.5 h-3.5 ${
                                star <= rev.rating
                                  ? 'fill-[#d49617] text-[#c78b0c]'
                                  : 'text-[#9ab0c0]'
                              }`}
                            />
                          ))}
                          <span className="ml-1 text-[11px] font-bold font-mono-num text-[#334b5f]">
                            {rev.rating}.0
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="text-[11px] font-mono-num text-[#465f73]">
                      {formatDateTimeId(rev.createdAtMs)}
                    </span>
                  </div>

                  <p className="text-sm text-[#1f3447] leading-relaxed whitespace-pre-line break-words pl-0 sm:pl-11">
                    {rev.comment}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
