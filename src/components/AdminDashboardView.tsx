import { useMemo, useState } from 'react';
import {
  Activity,
  AppWindow,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Database,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../firebase';
import type {
  AccessLogEntry,
  AccessRequest,
  ActivityEventType,
  ActivityLogEntry,
  AppCard,
  AppCardInput,
  AppReview,
  GrantType,
  PaidGrant,
} from '../types/app';
import {
  computeDailyOpenSeries,
  computeTopAppShares,
  formatDateTimeId,
  formatNumberId,
  summarizeVisitors,
} from '../utils/analytics';
import { AppArtwork } from './AppArtwork';
import { AppFormModal } from './AppFormModal';

interface AdminDashboardViewProps {
  authLoading: boolean;
  currentUserEmail: string | null;
  isAdminAuthorized: boolean;
  authError: string | null;
  usingStarterFallback: boolean;
  apps: AppCard[];
  accessLogs: AccessLogEntry[];
  activityLogs: ActivityLogEntry[];
  accessRequests: AccessRequest[];
  paidGrants: PaidGrant[];
  reviews: AppReview[];
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateApp: (input: AppCardInput) => Promise<void>;
  onUpdateApp: (appId: string, input: AppCardInput) => Promise<void>;
  onTogglePublish: (appId: string, nextPublished: boolean) => Promise<void>;
  onDeleteApp: (appId: string) => Promise<void>;
  onApprovePaymentRequest: (req: AccessRequest) => Promise<string>;
  onRejectPaymentRequest: (requestId: string) => Promise<void>;
  onGrantManualAccess: (params: {
    app: AppCard;
    grantKey: string;
    grantType: GrantType;
    recipientLabel: string;
  }) => Promise<string>;
  onRevokeGrant: (grantId: string) => Promise<void>;
  onSeedStarterApps: () => Promise<void>;
  onResetAllStats: () => Promise<{
    resetAppsCount: number;
    deletedReviewsCount: number;
    deletedLogsCount: number;
  }>;
  onToggleReviewVisibility: (reviewId: string, nextVisible: boolean) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onOpenMobileMenu: () => void;
  onBackFromAuth?: () => void;
  backFromAuthLabel?: string;
}

type AdminTab = 'overview' | 'apps' | 'payments' | 'reviews' | 'visitors';

const BAR_GRADIENTS = [
  'from-[#c7dfe8] to-[#8cb6c6]',
  'from-[#8ad0dc] to-[#53a5b6]',
  'from-[#7bb5be] to-[#4c8f99]',
  'from-[#4c8ea1] to-[#286374]',
  'from-[#6ca2ce] to-[#3f74a3]',
  'from-[#518499] to-[#2c5c70]',
  'from-[#6f6cb0] to-[#484488]',
];

export function AdminDashboardView({
  authLoading,
  currentUserEmail,
  isAdminAuthorized,
  authError,
  usingStarterFallback,
  apps,
  accessLogs,
  activityLogs,
  accessRequests,
  paidGrants,
  reviews,
  onSignInGoogle,
  onSignOut,
  onCreateApp,
  onUpdateApp,
  onTogglePublish,
  onDeleteApp,
  onApprovePaymentRequest,
  onRejectPaymentRequest,
  onGrantManualAccess,
  onRevokeGrant,
  onSeedStarterApps,
  onResetAllStats,
  onToggleReviewVisibility,
  onDeleteReview,
  onOpenMobileMenu,
  onBackFromAuth,
  backFromAuthLabel = 'Kembali',
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<AppCard | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resettingStats, setResettingStats] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [visitorFilterAppId, setVisitorFilterAppId] = useState<string>('ALL');
  const [activityEventFilter, setActivityEventFilter] = useState<'ALL' | ActivityEventType>('ALL');
  const [visitorSearch, setVisitorSearch] = useState('');
  const [reviewFilterAppId, setReviewFilterAppId] = useState<string>('ALL');
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Paid access manual grant & review state
  const [grantBusyId, setGrantBusyId] = useState<string | null>(null);
  const [manualAppId, setManualAppId] = useState<string>('');
  const [manualGrantType, setManualGrantType] = useState<GrantType>('visitor');
  const [manualGrantKey, setManualGrantKey] = useState('');
  const [manualRecipient, setManualRecipient] = useState('');
  const [copiedGrantKey, setCopiedGrantKey] = useState<string | null>(null);

  const paidApps = useMemo(
    () => apps.filter((a) => a.pricingType === 'paid'),
    [apps]
  );

  const pendingRequestsCount = useMemo(
    () => accessRequests.filter((r) => r.status === 'pending').length,
    [accessRequests]
  );

  const totalOpens = useMemo(
    () => apps.reduce((sum, app) => sum + app.openCount, 0),
    [apps]
  );

  const visitorSummaries = useMemo(
    () => summarizeVisitors(accessLogs),
    [accessLogs]
  );

  const totalUniqueVisitors = useMemo(() => {
    if (visitorSummaries.length > 0) return visitorSummaries.length;
    return apps.reduce((sum, app) => sum + app.uniqueVisitors, 0);
  }, [apps, visitorSummaries]);

  const topApp = useMemo(() => {
    return [...apps].sort((a, b) => b.openCount - a.openCount)[0];
  }, [apps]);

  const dailySeries = useMemo(
    () => computeDailyOpenSeries(accessLogs),
    [accessLogs]
  );

  const maxDailyCount = useMemo(
    () => Math.max(1, ...dailySeries.map((d) => d.count)),
    [dailySeries]
  );

  const topAppShares = useMemo(() => computeTopAppShares(apps), [apps]);

  const filteredLogs = useMemo(() => {
    const q = visitorSearch.trim().toLowerCase();
    return accessLogs.filter((log) => {
      if (visitorFilterAppId !== 'ALL' && log.appId !== visitorFilterAppId) {
        return false;
      }
      if (!q) return true;
      return (
        log.visitorName.toLowerCase().includes(q) ||
        log.appName.toLowerCase().includes(q) ||
        log.deviceLabel.toLowerCase().includes(q) ||
        (log.locationLabel ?? '').toLowerCase().includes(q)
      );
    });
  }, [accessLogs, visitorFilterAppId, visitorSearch]);

  const filteredVisitorSummaries = useMemo(
    () => summarizeVisitors(filteredLogs),
    [filteredLogs]
  );

  const filteredActivityLogs = useMemo(() => {
    const q = visitorSearch.trim().toLowerCase();
    const selectedAppName =
      visitorFilterAppId === 'ALL'
        ? null
        : apps.find((a) => a.id === visitorFilterAppId)?.name ?? null;
    return activityLogs.filter((entry) => {
      if (
        activityEventFilter !== 'ALL' &&
        entry.eventType !== activityEventFilter
      ) {
        return false;
      }
      if (selectedAppName && entry.targetName !== selectedAppName) {
        return false;
      }
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.actorIdentifier.toLowerCase().includes(q) ||
        entry.actionSummary.toLowerCase().includes(q) ||
        entry.targetName.toLowerCase().includes(q) ||
        entry.deviceLabel.toLowerCase().includes(q) ||
        (entry.locationLabel ?? '').toLowerCase().includes(q)
      );
    });
  }, [activityLogs, activityEventFilter, visitorFilterAppId, visitorSearch, apps]);

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return reviews.filter((rev) => {
      if (reviewFilterAppId !== 'ALL' && rev.appId !== reviewFilterAppId) {
        return false;
      }
      if (!q) return true;
      return (
        rev.reviewerName.toLowerCase().includes(q) ||
        rev.appName.toLowerCase().includes(q) ||
        rev.comment.toLowerCase().includes(q)
      );
    });
  }, [reviews, reviewFilterAppId, reviewSearch]);

  const handleOpenCreate = () => {
    setEditingApp(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (app: AppCard) => {
    setEditingApp(app);
    setModalOpen(true);
  };

  const handleFormSubmit = async (input: AppCardInput) => {
    setSaving(true);
    try {
      if (editingApp) {
        await onUpdateApp(editingApp.id, input);
        setActionNotice(`Kartu "${input.name}" berhasil diperbarui.`);
      } else {
        await onCreateApp(input);
        setActionNotice(`Kartu "${input.name}" berhasil ditambahkan ke katalog.`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSeedClick = async () => {
    setSeeding(true);
    setActionNotice(null);
    try {
      await onSeedStarterApps();
      setActionNotice('6 aplikasi bawaan berhasil disimpan ke Firestore.');
    } finally {
      setSeeding(false);
    }
  };

  const handleConfirmResetAll = async () => {
    setResettingStats(true);
    setActionNotice(null);
    try {
      const result = await onResetAllStats();
      setConfirmResetOpen(false);
      setActionNotice(
        `Reset selesai! ${result.resetAppsCount} aplikasi di-reset ke 0× dibuka, ${result.deletedReviewsCount} ulasan/bintang & ${result.deletedLogsCount} log akses dihapus.`
      );
    } finally {
      setResettingStats(false);
    }
  };

  const handleDeleteConfirm = async (app: AppCard) => {
    setSaving(true);
    try {
      await onDeleteApp(app.id);
      setConfirmDeleteId(null);
      setActionNotice(`Kartu "${app.name}" telah dihapus.`);
    } finally {
      setSaving(false);
    }
  };

  const handleApproveRequest = async (req: AccessRequest) => {
    setGrantBusyId(req.id);
    setActionNotice(null);
    try {
      const code = await onApprovePaymentRequest(req);
      setActionNotice(
        `Akses "${req.appName}" untuk ${req.buyerName} telah AKTIF! Kode akses cadangan: ${code}`
      );
    } finally {
      setGrantBusyId(null);
    }
  };

  const handleRejectRequest = async (req: AccessRequest) => {
    setGrantBusyId(req.id);
    setActionNotice(null);
    try {
      await onRejectPaymentRequest(req.id);
      setActionNotice(`Permintaan pembayaran dari ${req.buyerName} ditandai ditolak.`);
    } finally {
      setGrantBusyId(null);
    }
  };

  const handleManualGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetApp =
      paidApps.find((a) => a.id === manualAppId) ?? paidApps[0] ?? null;
    if (!targetApp) {
      setActionNotice('Belum ada aplikasi berbayar. Ubah jenis kartu menjadi Berbayar terlebih dahulu.');
      return;
    }
    if (manualGrantType === 'visitor' && manualGrantKey.trim().length < 4) {
      setActionNotice('Masukkan ID Pengunjung minimal 4 karakter.');
      return;
    }

    setGrantBusyId('manual');
    setActionNotice(null);
    try {
      const issuedKey = await onGrantManualAccess({
        app: targetApp,
        grantKey: manualGrantKey,
        grantType: manualGrantType,
        recipientLabel: manualRecipient.trim() || 'Pembeli Terverifikasi',
      });
      setManualGrantKey('');
      setManualRecipient('');
      setActionNotice(
        manualGrantType === 'code'
          ? `Kode akses "${issuedKey}" untuk ${targetApp.name} berhasil dibuat dan aktif.`
          : `Akses "${targetApp.name}" untuk ID ${issuedKey} berhasil diaktifkan.`
      );
    } finally {
      setGrantBusyId(null);
    }
  };

  const handleRevokeGrantClick = async (grant: PaidGrant) => {
    setGrantBusyId(grant.id);
    setActionNotice(null);
    try {
      await onRevokeGrant(grant.id);
      setActionNotice(`Akses "${grant.appName}" untuk ${grant.recipientLabel} telah dicabut.`);
    } finally {
      setGrantBusyId(null);
    }
  };

  const handleCopyKey = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedGrantKey(text);
      window.setTimeout(() => setCopiedGrantKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleToggleReviewClick = async (rev: AppReview) => {
    setReviewBusyId(rev.id);
    setActionNotice(null);
    try {
      await onToggleReviewVisibility(rev.id, !rev.isVisible);
      setActionNotice(
        !rev.isVisible
          ? `Ulasan dari ${rev.reviewerName} kini ditampilkan kembali.`
          : `Ulasan dari ${rev.reviewerName} disembunyikan dari publik.`
      );
    } finally {
      setReviewBusyId(null);
    }
  };

  const handleDeleteReviewClick = async (rev: AppReview) => {
    setReviewBusyId(rev.id);
    setActionNotice(null);
    try {
      await onDeleteReview(rev.id);
      setActionNotice(`Ulasan dari ${rev.reviewerName} pada ${rev.appName} telah dihapus.`);
    } finally {
      setReviewBusyId(null);
    }
  };

  // Unauthenticated or Non-Admin Gate (standalone auth view without sidebar)
  if (!isAdminAuthorized) {
    return (
      <div className="flex-1 min-w-0 flex flex-col justify-center py-6 px-2 sm:px-6">
        <div className="max-w-xl mx-auto w-full space-y-5">
          <div className="flex items-center justify-between gap-3">
            {onBackFromAuth ? (
              <button
                type="button"
                onClick={onBackFromAuth}
                className="clay-panel px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-[#1a3044] inline-flex items-center gap-2 cursor-pointer hover:brightness-105"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{backFromAuthLabel}</span>
              </button>
            ) : (
              <span />
            )}
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#1a2e40]">
              Masuk Dashboard Admin
            </h1>
          </div>

          <section className="clay-panel rounded-[28px] p-7 sm:p-10 w-full text-center">
            <div className="w-16 h-16 rounded-[22px] bg-[#24384e] text-[#cfe4ee] flex items-center justify-center mx-auto mb-5 shadow-[0_12px_22px_-6px_rgba(18,34,50,0.45)]">
              {currentUserEmail ? (
                <ShieldAlert className="w-8 h-8 text-[#f2c97d]" />
              ) : (
                <ShieldCheck className="w-8 h-8" />
              )}
            </div>

            <h2 className="font-display text-2xl font-bold text-[#142636]">
              {currentUserEmail
                ? 'Akun Bukan Admin Terdaftar'
                : 'Otentikasi Administrator'}
            </h2>

            <p className="mt-2.5 text-sm text-[#354d61] leading-relaxed max-w-md mx-auto">
              {currentUserEmail
                ? `Kamu masuk sebagai ${currentUserEmail}. Hak akses penuh untuk mengelola kartu aplikasi dan melihat log pengunjung hanya tersedia untuk admin (${ADMIN_EMAIL}).`
                : 'Masuk dengan akun Google Admin untuk mengelola daftar kartu aplikasi (tambah, ubah, hapus) dan memantau siapa saja yang membuka aplikasi beserta jumlahnya secara real-time.'}
            </p>

            {authError && (
              <div
                role="alert"
                className="mt-4 rounded-xl bg-[#b93838]/15 border border-[#b93838]/30 px-4 py-3 text-xs font-semibold text-[#7c1919]"
              >
                {authError}
              </div>
            )}

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void onSignInGoogle()}
                className="clay-btn-teal px-6 py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {authLoading ? 'Memeriksa sesi...' : 'Masuk dengan Google Admin'}
                </span>
              </button>

              {currentUserEmail && (
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="px-5 py-3 rounded-full bg-[#24384e]/12 hover:bg-[#24384e]/20 text-sm font-semibold text-[#192e40] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Ganti Akun</span>
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // Donut Chart SVG ring math
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningOffset = 0;

  return (
    <div className="flex-1 min-w-0 flex flex-col gap-5">
      {/* Top Admin Header */}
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
          <div>
            <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight text-[#1a2e40]">
              Dashboard Admin
            </h1>
            <p className="text-xs sm:text-sm text-[#354c60]">
              Kelola kartu aplikasi dan pantau statistik akses pengunjung secara real-time.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {usingStarterFallback && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedClick()}
              className="clay-panel px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-[#182e40] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Database className="w-4 h-4 text-[#2b6b7a]" />
              <span>{seeding ? 'Memuat...' : 'Simpan 6 Aplikasi Bawaan'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={resettingStats}
            onClick={() => setConfirmResetOpen((prev) => !prev)}
            className="clay-panel px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-[#8c1f1f] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap hover:brightness-105 disabled:opacity-60"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Semua ke 0</span>
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="clay-btn-teal px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Aplikasi</span>
          </button>
        </div>
      </header>

      {confirmResetOpen && (
        <div
          role="alertdialog"
          aria-label="Konfirmasi reset semua statistik dan ulasan"
          className="rounded-2xl bg-[#f5e3e3] border border-[#b93838]/35 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-[#5c1515]"
        >
          <p className="font-semibold">
            Yakin reset semua <strong>total dibuka, pengguna unik, penilaian bintang, komentar/ulasan, dan log akses</strong> kembali ke 0 / kosong?
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={resettingStats}
              onClick={() => void handleConfirmResetAll()}
              className="px-4 py-2 rounded-xl bg-[#a82727] hover:bg-[#8e1f1f] text-white text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {resettingStats ? 'Mereset...' : 'Ya, Reset Semua ke 0'}
            </button>
            <button
              type="button"
              disabled={resettingStats}
              onClick={() => setConfirmResetOpen(false)}
              className="px-3.5 py-2 rounded-xl bg-white/75 text-[#1b3042] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {actionNotice && (
        <div
          role="status"
          className="clay-card-teal rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold text-[#132b34] flex items-center justify-between gap-3"
        >
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-xs underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Segmented Admin Tabs */}
      <div
        role="tablist"
        aria-label="Menu dashboard admin"
        className="flex flex-wrap items-center gap-2"
      >
        {(
          [
            { id: 'overview', label: 'Ringkasan & Grafik', Icon: BarChart3 },
            { id: 'apps', label: `Kelola Kartu (${apps.length})`, Icon: AppWindow },
            {
              id: 'payments',
              label:
                pendingRequestsCount > 0
                  ? `Akses Berbayar (${pendingRequestsCount} Menunggu)`
                  : `Akses Berbayar (${paidGrants.length})`,
              Icon: CreditCard,
            },
            {
              id: 'reviews',
              label: `Ulasan (${reviews.length})`,
              Icon: MessageSquare,
            },
            {
              id: 'visitors',
              label: `Log Masuk & Aktivitas (${Math.max(activityLogs.length, accessLogs.length)})`,
              Icon: Users,
            },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#24384e] text-white shadow-[0_8px_16px_-4px_rgba(20,36,52,0.45)]'
                  : 'clay-panel text-[#22384b] hover:brightness-105'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview & Analytics Charts (Matching Image 1's 4 KPI Cards + Bar Chart + Donut Chart) */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* 4 Tactile Tinted KPI Cards matching Image 1 */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="clay-card-teal rounded-[24px] p-5">
              <div className="w-10 h-10 rounded-xl bg-white/30 text-[#183840] flex items-center justify-center mb-3.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)]">
                <AppWindow className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-[#1e4048]">Total Aplikasi</p>
              <p className="mt-1 font-display text-3xl font-bold font-mono-num text-[#10242a]">
                {formatNumberId(apps.length)}
              </p>
              <p className="mt-1 text-xs font-medium text-[#214852]">
                {apps.filter((a) => a.isPublished).length} aktif dipublikasikan
              </p>
            </div>

            <div className="clay-card-slate rounded-[24px] p-5">
              <div className="w-10 h-10 rounded-xl bg-white/35 text-[#1c3245] flex items-center justify-center mb-3.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65)]">
                <Activity className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-[#2a4256]">Total Pembukaan</p>
              <p className="mt-1 font-display text-3xl font-bold font-mono-num text-[#122332]">
                {formatNumberId(totalOpens)}
              </p>
              <p className="mt-1 text-xs font-medium text-[#30495e]">
                Pembaruan real-time
              </p>
            </div>

            <div className="clay-card-ice rounded-[24px] p-5">
              <div className="w-10 h-10 rounded-xl bg-white/45 text-[#1f3b52] flex items-center justify-center mb-3.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]">
                <Users className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-[#294961]">Pengguna Akses</p>
              <p className="mt-1 font-display text-3xl font-bold font-mono-num text-[#102638]">
                {formatNumberId(totalUniqueVisitors)}
              </p>
              <p className="mt-1 text-xs font-medium text-[#2d4e67]">
                {formatNumberId(accessLogs.length)} log terekam
              </p>
            </div>

            <div className="clay-card-lavender rounded-[24px] p-5">
              <div className="w-10 h-10 rounded-xl bg-white/25 text-[#181b3b] flex items-center justify-center mb-3.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.5)]">
                <Flame className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-[#23274c]">Terpopuler</p>
              <p className="mt-1 font-display text-xl font-bold text-[#10132b] truncate">
                {topApp?.name ?? 'Belum ada'}
              </p>
              <p className="mt-2 text-xs font-semibold font-mono-num text-[#1f2347]">
                {topApp ? `${formatNumberId(topApp.openCount)}× dibuka` : '0× dibuka'}
              </p>
            </div>
          </section>

          {/* 2-Column Chart Row matching Image 1's Listening Overview + Top Genres */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Bar Chart: Aktivitas 7 Hari Terakhir */}
            <div className="clay-panel rounded-[26px] p-6">
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="font-display text-lg font-bold text-[#16293a]">
                  Aktivitas Pembukaan (7 Hari)
                </h2>
                <span className="text-xs font-semibold text-[#3a5266]">Minggu Ini</span>
              </div>

              <div className="h-[196px] flex items-end justify-between gap-3 pt-4 px-2">
                {dailySeries.map((point, idx) => {
                  const pct = Math.max(12, Math.round((point.count / maxDailyCount) * 100));
                  return (
                    <div
                      key={point.dateKey}
                      className="flex-1 flex flex-col items-center justify-end h-full gap-2"
                    >
                      <span className="text-[11px] font-bold font-mono-num text-[#2a4256]">
                        {point.count}
                      </span>
                      <div className="w-full max-w-[34px] flex-1 flex items-end">
                        <div
                          style={{ height: `${pct}%` }}
                          className={`w-full rounded-t-xl rounded-b-lg bg-gradient-to-b ${
                            BAR_GRADIENTS[idx % BAR_GRADIENTS.length]
                          } shadow-[inset_0_2px_2px_rgba(255,255,255,0.45),0_6px_12px_-4px_rgba(20,38,54,0.32)] transition-all duration-300`}
                          title={`${point.label}: ${point.count} kali dibuka`}
                        />
                      </div>
                      <span className="text-xs font-semibold text-[#23394c]">
                        {point.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Donut Chart: Distribusi Aplikasi Terpopuler */}
            <div className="clay-panel rounded-[26px] p-6">
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="font-display text-lg font-bold text-[#16293a]">
                  Distribusi Aplikasi Terpopuler
                </h2>
                <span className="text-xs font-semibold font-mono-num text-[#3a5266]">
                  {formatNumberId(totalOpens)} total
                </span>
              </div>

              {topAppShares.length === 0 ? (
                <div className="h-[180px] flex items-center justify-center text-sm text-[#3d5468]">
                  Belum ada data pembukaan aplikasi.
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  <svg
                    viewBox="0 0 160 160"
                    className="w-40 h-40 shrink-0 -rotate-90 drop-shadow-[0_8px_14px_rgba(24,42,58,0.22)]"
                    role="img"
                    aria-label="Grafik donat distribusi pembukaan aplikasi"
                  >
                    <circle
                      cx="80"
                      cy="80"
                      r={donutRadius}
                      fill="none"
                      stroke="#92a7b5"
                      strokeWidth="24"
                    />
                    {topAppShares.map((slice) => {
                      const dash = (slice.percentage / 100) * donutCircumference;
                      const segmentOffset = runningOffset;
                      runningOffset += dash;
                      return (
                        <circle
                          key={slice.appId}
                          cx="80"
                          cy="80"
                          r={donutRadius}
                          fill="none"
                          stroke={slice.color}
                          strokeWidth="24"
                          strokeDasharray={`${dash} ${donutCircumference - dash}`}
                          strokeDashoffset={-segmentOffset}
                        />
                      );
                    })}
                  </svg>

                  <ul className="flex-1 w-full space-y-2.5">
                    {topAppShares.map((slice) => (
                      <li
                        key={slice.appId}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: slice.color }}
                            aria-hidden="true"
                          />
                          <span className="font-semibold text-[#182d3f] truncate">
                            {slice.appName}
                          </span>
                        </div>
                        <span className="font-mono-num font-bold text-[#223d52] shrink-0">
                          {slice.percentage}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Manage App Cards (CRUD) */}
      {activeTab === 'apps' && (
        <section className="clay-panel rounded-[26px] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#152736]">
                Daftar Kartu Aplikasi
              </h2>
              <p className="text-xs text-[#3b5266]">
                Tambah, edit, sembunyikan, atau hapus kartu aplikasi dengan hak akses penuh.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="clay-btn-teal px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Kartu Baru</span>
            </button>
          </div>

          {apps.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#395064]">Belum ada kartu aplikasi di database.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="clay-btn-teal px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Tambah Aplikasi Pertama
                </button>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedClick()}
                  className="px-4 py-2 rounded-xl bg-[#24384e] text-white text-xs font-semibold cursor-pointer"
                >
                  Muat 6 Aplikasi Bawaan
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1c3245]/14 text-xs font-bold text-[#324a5e]">
                    <th className="py-3 pr-4">Aplikasi</th>
                    <th className="py-3 px-3">Kategori</th>
                    <th className="py-3 px-3">Jenis / Harga</th>
                    <th className="py-3 px-3 text-right">Dibuka</th>
                    <th className="py-3 px-3 text-right">Pengguna Unik</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1c3245]/10 text-sm">
                  {apps.map((app) => (
                    <tr key={app.id} className="hover:bg-white/15 transition-colors">
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <AppArtwork
                            name={app.name}
                            iconPreset={app.iconPreset}
                            customIconUrl={app.customIconUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="font-display font-bold text-[#142534] truncate">
                              {app.name}
                            </p>
                            <p className="text-xs text-[#3f576b] truncate max-w-[240px]">
                              {app.targetUrl}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-xs font-semibold text-[#233a4e] whitespace-nowrap">
                        {app.category}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {app.pricingType === 'paid' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#24384e] text-[#f7dca1] text-xs font-bold">
                            <Lock className="w-3 h-3" />
                            <span>Paid · {app.priceLabel}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#185a4a]/16 text-[#114237] text-xs font-bold">
                            <Unlock className="w-3 h-3" />
                            <span>Gratis</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num font-bold text-[#142534]">
                        {formatNumberId(app.openCount)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num font-semibold text-[#263f54]">
                        {formatNumberId(app.uniqueVisitors)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-bold ${
                            app.isPublished ? 'text-[#145e49]' : 'text-[#734f17]'
                          }`}
                        >
                          {app.isPublished ? 'Aktif' : 'Draft'}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                        {confirmDeleteId === app.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleDeleteConfirm(app)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#a82727] text-white text-xs font-semibold cursor-pointer"
                            >
                              Ya, Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#24384e]/15 text-[#192e40] text-xs font-semibold cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void onTogglePublish(app.id, !app.isPublished)
                              }
                              aria-label={
                                app.isPublished
                                  ? `Sembunyikan ${app.name}`
                                  : `Publikasikan ${app.name}`
                              }
                              title={app.isPublished ? 'Jadikan Draft' : 'Publikasikan'}
                              className="p-2 rounded-xl bg-[#24384e]/10 hover:bg-[#24384e]/20 text-[#1b3246] cursor-pointer"
                            >
                              {app.isPublished ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(app)}
                              aria-label={`Edit ${app.name}`}
                              title="Edit kartu"
                              className="p-2 rounded-xl bg-[#24384e]/10 hover:bg-[#24384e]/20 text-[#1b3246] cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(app.id)}
                              aria-label={`Hapus ${app.name}`}
                              title="Hapus kartu"
                              className="p-2 rounded-xl bg-[#a82727]/12 hover:bg-[#a82727]/22 text-[#8c1f1f] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2.5: Paid Access & Payment Approvals */}
      {activeTab === 'payments' && (
        <div className="space-y-5">
          {/* Incoming Buyer Payment Confirmation Requests */}
          <section className="clay-panel rounded-[26px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#152736]">
                  Konfirmasi Pembayaran Masuk
                </h2>
                <p className="text-xs text-[#3b5266] mt-0.5">
                  Klik <strong>Beri Akses</strong> setelah pembayaran diverifikasi agar browser pembeli otomatis terbuka dan mendapat kode akses cadangan.
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-[#24384e] text-[#f7dca1] text-xs font-bold">
                {pendingRequestsCount} Menunggu Verifikasi
              </span>
            </div>

            {accessRequests.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#3c5468]">
                Belum ada konfirmasi pembayaran masuk dari pembeli.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1c3245]/14 text-xs font-bold text-[#324a5e]">
                      <th className="py-3 pr-4">Pembeli & ID</th>
                      <th className="py-3 px-3">Aplikasi</th>
                      <th className="py-3 px-3">Kontak & Metode</th>
                      <th className="py-3 px-3">Catatan Transfer</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1c3245]/10 text-sm">
                    {accessRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-white/15">
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <p className="font-bold text-[#142534]">{req.buyerName}</p>
                          <p className="text-[11px] font-mono text-[#445c70]">
                            {req.visitorId}
                          </p>
                          <p className="text-[11px] text-[#4b6276]">
                            {formatDateTimeId(req.createdAtMs)}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-[#183847] whitespace-nowrap">
                          {req.appName}
                        </td>
                        <td className="py-3.5 px-3 text-xs text-[#1f374a]">
                          <p className="font-semibold">{req.buyerContact}</p>
                          <p className="text-[#455e72]">{req.paymentMethod}</p>
                        </td>
                        <td className="py-3.5 px-3 text-xs text-[#22394c] max-w-[240px]">
                          <p className="line-clamp-2">{req.paymentNote}</p>
                          {req.accessCode && (
                            <p className="mt-1 font-mono font-bold text-[#145e49]">
                              Kode: {req.accessCode}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-bold ${
                              req.status === 'approved'
                                ? 'bg-[#185a4a]/18 text-[#11483b]'
                                : req.status === 'rejected'
                                ? 'bg-[#a82727]/15 text-[#871b1b]'
                                : 'bg-[#c58e28]/20 text-[#6e4b09]'
                            }`}
                          >
                            {req.status === 'approved'
                              ? 'Disetujui'
                              : req.status === 'rejected'
                              ? 'Ditolak'
                              : 'Menunggu'}
                          </span>
                        </td>
                        <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                          {req.status === 'pending' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={grantBusyId === req.id}
                                onClick={() => void handleApproveRequest(req)}
                                className="px-3 py-1.5 rounded-xl bg-[#185e4c] hover:bg-[#144d3e] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Beri Akses</span>
                              </button>
                              <button
                                type="button"
                                disabled={grantBusyId === req.id}
                                onClick={() => void handleRejectRequest(req)}
                                className="px-2.5 py-1.5 rounded-xl bg-[#a82727]/14 hover:bg-[#a82727]/22 text-[#8a1e1e] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Tolak</span>
                              </button>
                            </div>
                          ) : req.accessCode ? (
                            <button
                              type="button"
                              onClick={() => void handleCopyKey(req.accessCode!)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#24384e]/12 hover:bg-[#24384e]/20 text-[#182e40] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedGrantKey === req.accessCode ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>Salin Kode</span>
                            </button>
                          ) : (
                            <span className="text-xs text-[#4b6276]">Selesai</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Manual Paid Access Grant / Access Code Generator */}
          <section className="clay-panel rounded-[26px] p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-[#152736] inline-flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#2d6d7c]" />
              <span>Beri Akses Manual / Buat Kode Akses</span>
            </h2>
            <p className="text-xs text-[#3b5266] mt-0.5 mb-4">
              Aktifkan akses aplikasi berbayar secara langsung untuk ID Pengunjung pembeli atau buat kode akses baru yang bisa dikirim lewat WhatsApp.
            </p>

            {paidApps.length === 0 ? (
              <p className="text-xs font-semibold text-[#6e4b09] bg-[#c58e28]/15 rounded-xl px-4 py-3">
                Belum ada kartu aplikasi bertipe Berbayar. Edit salah satu kartu di tab Kelola Kartu lalu pilih jenis Berbayar (Paid).
              </p>
            ) : (
              <form
                onSubmit={handleManualGrantSubmit}
                className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label
                    htmlFor="manual-grant-app"
                    className="block text-xs font-bold text-[#1d3245] mb-1"
                  >
                    Aplikasi Berbayar
                  </label>
                  <select
                    id="manual-grant-app"
                    value={manualAppId || paidApps[0]?.id || ''}
                    onChange={(e) => setManualAppId(e.target.value)}
                    className="clay-input w-full rounded-xl px-3 py-2 text-xs font-semibold text-[#142534]"
                  >
                    {paidApps.map((app) => (
                      <option key={app.id} value={app.id}>
                        {app.name} ({app.priceLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="manual-grant-type"
                    className="block text-xs font-bold text-[#1d3245] mb-1"
                  >
                    Metode Aktivasi
                  </label>
                  <select
                    id="manual-grant-type"
                    value={manualGrantType}
                    onChange={(e) =>
                      setManualGrantType(e.target.value as GrantType)
                    }
                    className="clay-input w-full rounded-xl px-3 py-2 text-xs font-semibold text-[#142534]"
                  >
                    <option value="visitor">Buka via ID Pengunjung</option>
                    <option value="code">Buat Kode Akses (Otomatis / Kustom)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="manual-grant-key"
                    className="block text-xs font-bold text-[#1d3245] mb-1"
                  >
                    {manualGrantType === 'visitor'
                      ? 'ID Pengunjung Pembeli *'
                      : 'Kode Kustom (Opsional)'}
                  </label>
                  <input
                    id="manual-grant-key"
                    type="text"
                    maxLength={64}
                    value={manualGrantKey}
                    onChange={(e) => setManualGrantKey(e.target.value)}
                    placeholder={
                      manualGrantType === 'visitor'
                        ? 'vis_xxxx_yyyy'
                        : 'Kosongkan = acak otomatis'
                    }
                    className="clay-input w-full rounded-xl px-3 py-2 text-xs font-mono text-[#142534]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="manual-grant-recipient"
                    className="block text-xs font-bold text-[#1d3245] mb-1"
                  >
                    Nama Pembeli / Catatan
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="manual-grant-recipient"
                      type="text"
                      maxLength={80}
                      value={manualRecipient}
                      onChange={(e) => setManualRecipient(e.target.value)}
                      placeholder="Nama pembeli"
                      className="clay-input flex-1 min-w-0 rounded-xl px-3 py-2 text-xs text-[#142534]"
                    />
                    <button
                      type="submit"
                      disabled={grantBusyId === 'manual'}
                      className="clay-btn-teal px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      Aktifkan
                    </button>
                  </div>
                </div>
              </form>
            )}
          </section>

          {/* Active Paid Grants List */}
          <section className="clay-panel rounded-[26px] p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-[#152736] mb-3">
              Daftar Akses Berbayar Aktif ({paidGrants.length})
            </h2>

            {paidGrants.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#3c5468]">
                Belum ada pengguna atau kode akses yang diaktifkan untuk aplikasi berbayar.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1c3245]/14 text-xs font-bold text-[#324a5e]">
                      <th className="py-2.5 pr-4">Penerima</th>
                      <th className="py-2.5 px-3">Aplikasi</th>
                      <th className="py-2.5 px-3">Tipe</th>
                      <th className="py-2.5 px-3">ID / Kode Akses</th>
                      <th className="py-2.5 px-3">Diaktifkan</th>
                      <th className="py-2.5 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1c3245]/10 text-sm">
                    {paidGrants.map((grant) => (
                      <tr key={grant.id} className="hover:bg-white/15">
                        <td className="py-3 pr-4 font-bold text-[#142534] whitespace-nowrap">
                          {grant.recipientLabel}
                        </td>
                        <td className="py-3 px-3 font-semibold text-[#1b4658] whitespace-nowrap">
                          {grant.appName}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold text-[#2d465a] whitespace-nowrap">
                          {grant.grantType === 'code' ? 'Kode Akses' : 'ID Perangkat'}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs font-bold text-[#142534] whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span>{grant.grantKey}</span>
                            <button
                              type="button"
                              onClick={() => void handleCopyKey(grant.grantKey)}
                              aria-label={`Salin ${grant.grantKey}`}
                              className="p-1 rounded bg-[#24384e]/10 hover:bg-[#24384e]/20 text-[#182e40] cursor-pointer"
                            >
                              {copiedGrantKey === grant.grantKey ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-num text-xs text-[#3b5266] whitespace-nowrap">
                          {formatDateTimeId(grant.grantedAtMs)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={grantBusyId === grant.id}
                            onClick={() => void handleRevokeGrantClick(grant)}
                            className="px-2.5 py-1.5 rounded-xl bg-[#a82727]/14 hover:bg-[#a82727]/24 text-[#8c1f1f] text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            Cabut Akses
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2.8: Reviews & Ratings Moderation */}
      {activeTab === 'reviews' && (
        <div className="space-y-5">
          <div className="clay-panel rounded-[22px] p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="clay-input flex-1 flex items-center gap-2 rounded-xl px-3.5 py-2">
              <Search className="w-4 h-4 text-[#435b6f] shrink-0" />
              <label htmlFor="admin-review-search" className="sr-only">
                Cari nama pengulas, aplikasi, atau komentar
              </label>
              <input
                id="admin-review-search"
                type="search"
                value={reviewSearch}
                onChange={(e) => setReviewSearch(e.target.value)}
                placeholder="Cari pengulas, nama aplikasi, atau isi komentar..."
                className="w-full bg-transparent text-sm text-[#152736] placeholder:text-[#52697d] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="filter-reviews-by-app"
                className="text-xs font-bold text-[#243a4d] whitespace-nowrap"
              >
                Filter Aplikasi:
              </label>
              <select
                id="filter-reviews-by-app"
                value={reviewFilterAppId}
                onChange={(e) => setReviewFilterAppId(e.target.value)}
                className="clay-input rounded-xl px-3 py-2 text-xs font-semibold text-[#152736] focus:outline-none"
              >
                <option value="ALL">Semua Aplikasi</option>
                {apps.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <section className="clay-panel rounded-[26px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#152736]">
                  Moderasi Penilaian & Komentar ({filteredReviews.length})
                </h2>
                <p className="text-xs text-[#3b5266] mt-0.5">
                  Pantau penilaian bintang dan komentar pengguna, sembunyikan sementara, atau hapus ulasan yang tidak pantas.
                </p>
              </div>
            </div>

            {filteredReviews.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#3c5468]">
                Belum ada penilaian atau komentar yang cocok dengan filter saat ini.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      rev.isVisible
                        ? 'bg-[#dce7ee]/75 border-white/50'
                        : 'bg-[#b7c7d3]/65 border-[#8c1f1f]/25 opacity-80'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#142534]">
                          {rev.reviewerName}
                        </span>
                        <span className="text-xs font-semibold text-[#235466]">
                          · {rev.appName}
                        </span>
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-[#24384e] text-[#f7dca1] text-xs font-bold font-mono-num">
                          <Star className="w-3 h-3 fill-current" />
                          <span>{rev.rating}.0</span>
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                            rev.isVisible
                              ? 'bg-[#185a4a]/16 text-[#114237]'
                              : 'bg-[#a82727]/15 text-[#8c1f1f]'
                          }`}
                        >
                          {rev.isVisible ? 'Tampil Publik' : 'Disembunyikan'}
                        </span>
                        <span className="text-[11px] font-mono-num text-[#4a6275]">
                          {formatDateTimeId(rev.createdAtMs)}
                        </span>
                      </div>
                      <p className="text-sm text-[#1d3345] leading-relaxed whitespace-pre-line break-words">
                        {rev.comment}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={reviewBusyId === rev.id}
                        onClick={() => void handleToggleReviewClick(rev)}
                        className="px-3 py-1.5 rounded-xl bg-[#24384e]/12 hover:bg-[#24384e]/20 text-[#192e40] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {rev.isVisible ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Sembunyikan</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Tampilkan</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={reviewBusyId === rev.id}
                        onClick={() => void handleDeleteReviewClick(rev)}
                        className="px-3 py-1.5 rounded-xl bg-[#a82727]/14 hover:bg-[#a82727]/24 text-[#8c1f1f] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: Entry, Admin Management & Visitor Access Logs */}
      {activeTab === 'visitors' && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="clay-panel rounded-[22px] p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="clay-input flex-1 flex items-center gap-2 rounded-xl px-3.5 py-2">
              <Search className="w-4 h-4 text-[#435b6f] shrink-0" />
              <label htmlFor="admin-visitor-search" className="sr-only">
                Cari nama, lokasi, aktivitas, aplikasi, atau perangkat
              </label>
              <input
                id="admin-visitor-search"
                type="search"
                value={visitorSearch}
                onChange={(e) => setVisitorSearch(e.target.value)}
                placeholder="Cari nama, lokasi (kota/negara), aktivitas, atau perangkat..."
                className="w-full bg-transparent text-sm text-[#152736] placeholder:text-[#52697d] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="filter-activity-event"
                  className="text-xs font-bold text-[#243a4d] whitespace-nowrap"
                >
                  Jenis:
                </label>
                <select
                  id="filter-activity-event"
                  value={activityEventFilter}
                  onChange={(e) =>
                    setActivityEventFilter(
                      e.target.value as 'ALL' | ActivityEventType
                    )
                  }
                  className="clay-input rounded-xl px-3 py-2 text-xs font-semibold text-[#152736] focus:outline-none"
                >
                  <option value="ALL">Semua Aktivitas</option>
                  <option value="enter_app">Masuk Aplikasi</option>
                  <option value="open_app">Buka Kartu</option>
                  <option value="admin_login">Login Admin</option>
                  <option value="admin_manage">Kelola Admin</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="filter-by-app"
                  className="text-xs font-bold text-[#243a4d] whitespace-nowrap"
                >
                  Aplikasi:
                </label>
                <select
                  id="filter-by-app"
                  value={visitorFilterAppId}
                  onChange={(e) => setVisitorFilterAppId(e.target.value)}
                  className="clay-input rounded-xl px-3 py-2 text-xs font-semibold text-[#152736] focus:outline-none"
                >
                  <option value="ALL">Semua Aplikasi</option>
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name} ({app.openCount}×)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Unified Entry & Admin Management Audit Log */}
          <section className="clay-panel rounded-[26px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#152736]">
                  Log Masuk &amp; Pengelolaan Aplikasi ({filteredActivityLogs.length})
                </h2>
                <p className="text-xs text-[#3b5266] mt-0.5">
                  Menampilkan nama, lokasi asal, dan aktivitas setiap orang yang masuk ke Alief Store maupun Admin yang mengelola aplikasi secara real-time.
                </p>
              </div>
            </div>

            {filteredActivityLogs.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#3c5468]">
                Belum ada catatan masuk atau aktivitas pengelolaan yang cocok dengan filter saat ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1c3245]/14 text-xs font-bold text-[#324a5e]">
                      <th className="py-3 pr-4">Waktu</th>
                      <th className="py-3 px-3">Nama &amp; Peran</th>
                      <th className="py-3 px-3">Aktivitas / Pengelolaan</th>
                      <th className="py-3 px-3">Lokasi</th>
                      <th className="py-3 pl-3 text-right">Perangkat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1c3245]/10 text-sm">
                    {filteredActivityLogs.slice(0, 100).map((entry) => {
                      const isAdminEntry = entry.actorRole === 'admin';
                      const eventBadge =
                        entry.eventType === 'admin_manage'
                          ? 'Kelola Aplikasi'
                          : entry.eventType === 'admin_login'
                          ? 'Login Admin'
                          : entry.eventType === 'open_app'
                          ? 'Buka Aplikasi'
                          : 'Masuk Katalog';
                      return (
                        <tr key={entry.id} className="hover:bg-white/15">
                          <td className="py-3.5 pr-4 font-mono-num text-xs text-[#2e475c] whitespace-nowrap">
                            {formatDateTimeId(entry.createdAtMs)}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#142534]">
                                {entry.actorName}
                              </span>
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
                                  isAdminEntry
                                    ? 'bg-[#24384e] text-[#f7dca1]'
                                    : 'bg-[#185a4a]/16 text-[#114237]'
                                }`}
                              >
                                {isAdminEntry ? 'Admin' : 'Pengunjung'}
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-[#445c70]">
                              {entry.actorIdentifier}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 text-xs sm:text-sm text-[#1a3446]">
                            <span className="inline-block mr-2 px-2 py-0.5 rounded-md bg-white/55 text-[#224257] text-[10.5px] font-bold">
                              {eventBadge}
                            </span>
                            <span className="font-semibold">{entry.actionSummary}</span>
                          </td>
                          <td className="py-3.5 px-3 text-xs text-[#244358] whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#2c6b7a] shrink-0" aria-hidden="true" />
                              <span>{entry.locationLabel || 'Belum tercatat'}</span>
                            </span>
                          </td>
                          <td className="py-3.5 pl-3 text-right text-xs text-[#3b5266] whitespace-nowrap">
                            {entry.deviceLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Per-Visitor Breakdown Table */}
          <section className="clay-panel rounded-[26px] p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-[#152736]">
              Rekap Pengunjung (Siapa yang Akses &amp; Jumlah Buka per Aplikasi)
            </h2>
            <p className="text-xs text-[#3b5266] mt-0.5 mb-4">
              Menampilkan nama dan lokasi setiap pengguna yang pernah membuka aplikasi beserta rincian jumlah bukanya.
            </p>

            {filteredVisitorSummaries.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#3c5468]">
                Belum ada log pembukaan aplikasi yang cocok dengan filter saat ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1c3245]/14 text-xs font-bold text-[#324a5e]">
                      <th className="py-3 pr-4">Nama Pengunjung</th>
                      <th className="py-3 px-3">Lokasi</th>
                      <th className="py-3 px-3">Perangkat</th>
                      <th className="py-3 px-3 text-right">Total Buka</th>
                      <th className="py-3 px-3">Aplikasi Dibuka &amp; Jumlah</th>
                      <th className="py-3 pl-3 text-right">Terakhir Aktif</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1c3245]/10 text-sm">
                    {filteredVisitorSummaries.map((visitor) => (
                      <tr key={visitor.visitorId} className="hover:bg-white/15">
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <p className="font-bold text-[#142534]">{visitor.visitorName}</p>
                          <p className="text-[11px] font-mono text-[#445c70]">
                            ID: {visitor.visitorId}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 text-xs font-medium text-[#244358] whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#2c6b7a] shrink-0" aria-hidden="true" />
                            <span>{visitor.locationLabel || 'Belum tercatat'}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-xs font-medium text-[#2c4457] whitespace-nowrap">
                          {visitor.deviceLabel}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-num font-bold text-[#142534]">
                          {formatNumberId(visitor.totalOpens)}×
                        </td>
                        <td className="py-3.5 px-3 text-xs text-[#1f374a]">
                          {visitor.perAppCounts
                            .map((item) => `${item.appName} (${item.count}×)`)
                            .join(' · ')}
                        </td>
                        <td className="py-3.5 pl-3 text-right font-mono-num text-xs text-[#2d465a] whitespace-nowrap">
                          {formatDateTimeId(visitor.lastOpenedAtMs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Real-Time Chronological Feed */}
          <section className="clay-panel rounded-[26px] p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-[#152736] mb-4">
              Log Pembukaan Aplikasi Real-Time Terbaru
            </h2>

            {filteredLogs.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#3c5468]">
                Belum ada riwayat pembukaan aplikasi.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1c3245]/14 text-xs font-bold text-[#324a5e]">
                      <th className="py-2.5 pr-4">Waktu</th>
                      <th className="py-2.5 px-3">Nama Pengunjung</th>
                      <th className="py-2.5 px-3">Aplikasi Dibuka</th>
                      <th className="py-2.5 px-3">Lokasi</th>
                      <th className="py-2.5 pl-3 text-right">Perangkat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1c3245]/10 text-sm">
                    {filteredLogs.slice(0, 60).map((log) => (
                      <tr key={log.id} className="hover:bg-white/15">
                        <td className="py-3 pr-4 font-mono-num text-xs text-[#2e475c] whitespace-nowrap">
                          {formatDateTimeId(log.openedAtMs)}
                        </td>
                        <td className="py-3 px-3 font-semibold text-[#152736] whitespace-nowrap">
                          {log.visitorName}
                        </td>
                        <td className="py-3 px-3 font-semibold text-[#1c4b5c] whitespace-nowrap">
                          {log.appName}
                        </td>
                        <td className="py-3 px-3 text-xs text-[#244358] whitespace-nowrap">
                          {log.locationLabel || 'Belum tercatat'}
                        </td>
                        <td className="py-3 pl-3 text-right text-xs text-[#3b5266] whitespace-nowrap">
                          {log.deviceLabel}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      <AppFormModal
        open={modalOpen}
        editingApp={editingApp}
        saving={saving}
        onClose={() => setModalOpen(false)}
        onSubmit={handleFormSubmit}
      />
    </div>
  );
}
