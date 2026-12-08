import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ADMIN_EMAIL, auth, googleProvider } from './firebase';
import { SAMPLE_ACCESS_LOGS, STARTER_APPS } from './data/starterApps';
import {
  approveAccessRequestInFirestore,
  createAppCardInFirestore,
  deleteAppCardInFirestore,
  deleteAppReviewInFirestore,
  grantManualPaidAccessInFirestore,
  recordAppOpenInFirestore,
  rejectAccessRequestInFirestore,
  resetAllCatalogMetricsInFirestore,
  revokePaidGrantInFirestore,
  seedStarterAppsToFirestore,
  submitAccessRequestInFirestore,
  submitAppReviewInFirestore,
  subscribeToAccessLogs,
  subscribeToAccessRequests,
  subscribeToAppReviews,
  subscribeToApps,
  subscribeToPaidGrants,
  subscribeToVisitorPaidGrant,
  toggleAppPublishInFirestore,
  toggleReviewVisibilityInFirestore,
  updateAppCardInFirestore,
  verifyAccessCodeGrant,
} from './services/catalogService';
import type {
  AccessLogEntry,
  AccessRequest,
  AccessRequestInput,
  ActiveNavSection,
  AppCard,
  AppCardInput,
  AppCategory,
  AppReview,
  AppReviewInput,
  GrantType,
  PaidGrant,
  PricingFilter,
  VisitorProfile,
} from './types/app';
import {
  buildGrantDocId,
  filterApps,
  formatFirebaseAuthError,
  generateAccessCode,
  hasUnlockedAppAccess,
  type SortOrder,
} from './utils/analytics';
import {
  clearLocalOpenHistory,
  detectDeviceLabel,
  loadLocalOpenHistory,
  loadVisitorProfile,
  saveLocalOpenHistory,
  saveVisitorProfile,
} from './utils/visitor';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AppDetailView } from './components/AppDetailView';
import { CatalogView } from './components/CatalogView';
import { Sidebar } from './components/Sidebar';
import { VisitorHistoryView } from './components/VisitorHistoryView';
import { WelcomeScreen } from './components/WelcomeScreen';

function shouldAutostartFromQuery(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

export default function App() {
  const [visitor, setVisitor] = useState<VisitorProfile>(() => loadVisitorProfile());
  const [localHistory, setLocalHistory] = useState<AccessLogEntry[]>(() =>
    loadLocalOpenHistory()
  );
  const [showWelcome, setShowWelcome] = useState<boolean>(
    () => !shouldAutostartFromQuery()
  );
  const [activeSection, setActiveSection] = useState<ActiveNavSection>('catalog');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Filter & search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<AppCategory | 'Semua'>('Semua');
  const [pricingFilter, setPricingFilter] = useState<PricingFilter>('all');
  const [sortBy, setSortBy] = useState<SortOrder>('popular');

  // Firebase Auth state (strictly for Admin access)
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Live Firestore catalog, access logs, payment requests & paid grants state
  const [cloudApps, setCloudApps] = useState<AppCard[] | null>(null);
  const [appsLoading, setAppsLoading] = useState(true);
  const [starterFallbackApps, setStarterFallbackApps] = useState<AppCard[]>(STARTER_APPS);
  const [cloudAccessLogs, setCloudAccessLogs] = useState<AccessLogEntry[] | null>(null);
  const [cloudAccessRequests, setCloudAccessRequests] = useState<AccessRequest[]>([]);
  const [cloudPaidGrants, setCloudPaidGrants] = useState<PaidGrant[]>([]);
  const [cloudReviews, setCloudReviews] = useState<AppReview[]>([]);
  const [fallbackRequests, setFallbackRequests] = useState<AccessRequest[]>([]);
  const [fallbackGrants, setFallbackGrants] = useState<PaidGrant[]>([]);
  const [fallbackReviews, setFallbackReviews] = useState<AppReview[]>([]);
  const [liveVisitorGrantUnlocked, setLiveVisitorGrantUnlocked] = useState(false);
  const [isRecordingOpen, setIsRecordingOpen] = useState(false);

  const isAdminAuthorized = Boolean(
    authUser &&
      authUser.emailVerified &&
      authUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  // Listen to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Real-time Firestore listener for app cards
  useEffect(() => {
    setAppsLoading(true);
    const unsub = subscribeToApps(
      isAdminAuthorized,
      (items) => {
        setCloudApps(items);
        setAppsLoading(false);
      },
      () => {
        setCloudApps([]);
        setAppsLoading(false);
      }
    );
    return () => unsub();
  }, [isAdminAuthorized]);

  // Real-time Firestore listener for user ratings & comments
  useEffect(() => {
    const unsub = subscribeToAppReviews(
      isAdminAuthorized,
      (items) => setCloudReviews(items),
      () => setCloudReviews([])
    );
    return () => unsub();
  }, [isAdminAuthorized]);


  // Real-time Firestore listeners for Admin-only collections (accessLogs, accessRequests, paidGrants)
  useEffect(() => {
    if (!isAdminAuthorized) {
      setCloudAccessLogs(null);
      setCloudAccessRequests([]);
      setCloudPaidGrants([]);
      return;
    }
    const unsubLogs = subscribeToAccessLogs(
      (logs) => setCloudAccessLogs(logs),
      () => setCloudAccessLogs([])
    );
    const unsubReqs = subscribeToAccessRequests(
      (reqs) => setCloudAccessRequests(reqs),
      () => setCloudAccessRequests([])
    );
    const unsubGrants = subscribeToPaidGrants(
      (grants) => setCloudPaidGrants(grants),
      () => setCloudPaidGrants([])
    );
    return () => {
      unsubLogs();
      unsubReqs();
      unsubGrants();
    };
  }, [isAdminAuthorized]);

  const usingStarterFallback =
    !appsLoading && (cloudApps === null || cloudApps.length === 0);

  // Use live Firestore docs when present; show starter catalog seamlessly before first admin seed
  const allApps: AppCard[] =
    cloudApps && cloudApps.length > 0 ? cloudApps : starterFallbackApps;

  const selectedApp = useMemo(
    () => allApps.find((a) => a.id === selectedAppId) ?? null,
    [allApps, selectedAppId]
  );

  // Real-time single-doc listener for visitor's paid grant on the currently open paid app
  useEffect(() => {
    if (!selectedApp || selectedApp.pricingType !== 'paid' || usingStarterFallback) {
      setLiveVisitorGrantUnlocked(false);
      return;
    }

    const unsub = subscribeToVisitorPaidGrant(
      selectedApp.id,
      visitor.visitorId,
      (unlocked) => {
        setLiveVisitorGrantUnlocked(unlocked);
        if (unlocked) {
          setVisitor((prev) => {
            if (prev.unlockedAppIds.includes(selectedApp.id)) return prev;
            const next: VisitorProfile = {
              ...prev,
              unlockedAppIds: [...prev.unlockedAppIds, selectedApp.id],
              pendingRequestAppIds: prev.pendingRequestAppIds.filter(
                (id) => id !== selectedApp.id
              ),
            };
            saveVisitorProfile(next);
            return next;
          });
        }
      }
    );
    return () => unsub();
  }, [selectedApp, visitor.visitorId, usingStarterFallback]);

  const adminAccessLogs: AccessLogEntry[] = useMemo(() => {
    if (!usingStarterFallback && cloudAccessLogs !== null) {
      return cloudAccessLogs;
    }
    return [...localHistory, ...SAMPLE_ACCESS_LOGS].sort(
      (a, b) => b.openedAtMs - a.openedAtMs
    );
  }, [usingStarterFallback, cloudAccessLogs, localHistory]);

  const adminAccessRequests: AccessRequest[] = usingStarterFallback
    ? fallbackRequests
    : cloudAccessRequests;

  const adminPaidGrants: PaidGrant[] = usingStarterFallback
    ? fallbackGrants
    : cloudPaidGrants;

  const allReviews: AppReview[] = usingStarterFallback
    ? fallbackReviews
    : cloudReviews;

  const visibleReviews: AppReview[] = useMemo(
    () => allReviews.filter((r) => r.isVisible),
    [allReviews]
  );

  const publishedApps = useMemo(
    () => allApps.filter((a) => a.isPublished),
    [allApps]
  );

  const totalLiveOpens = useMemo(
    () => publishedApps.reduce((sum, item) => sum + item.openCount, 0),
    [publishedApps]
  );

  const visibleCatalogApps = useMemo(() => {
    const effectiveSort: SortOrder =
      activeSection === 'popular' ? 'popular' : sortBy;
    return filterApps(
      allApps,
      searchQuery,
      selectedCategory,
      effectiveSort,
      true,
      pricingFilter
    );
  }, [allApps, activeSection, searchQuery, selectedCategory, pricingFilter, sortBy]);

  const updateVisitorName = (nextName: string) => {
    const cleaned = nextName.trim().slice(0, 60) || 'Pengunjung';
    const nextProfile: VisitorProfile = {
      ...visitor,
      visitorName: cleaned,
    };
    setVisitor(nextProfile);
    saveVisitorProfile(nextProfile);
  };

  const handleEnterCatalogFromWelcome = (name: string) => {
    updateVisitorName(name);
    setActiveSection('catalog');
    setSelectedAppId(null);
    setShowWelcome(false);
  };

  const handleEnterAdminFromWelcome = (name: string) => {
    updateVisitorName(name);
    setActiveSection('admin');
    setSelectedAppId(null);
    setShowWelcome(false);
  };

  const handleSubmitPaymentRequest = async (
    app: AppCard,
    input: AccessRequestInput
  ) => {
    if (usingStarterFallback) {
      const fakeReq: AccessRequest = {
        id: `req_local_${Date.now()}`,
        appId: app.id,
        appName: app.name,
        visitorId: visitor.visitorId,
        buyerName: input.buyerName.trim(),
        buyerContact: input.buyerContact.trim(),
        paymentMethod: input.paymentMethod.trim(),
        paymentNote: input.paymentNote.trim(),
        status: 'pending',
        createdAtMs: Date.now(),
      };
      setFallbackRequests((prev) => [fakeReq, ...prev]);
    } else {
      await submitAccessRequestInFirestore({
        app,
        visitorId: visitor.visitorId,
        input,
      });
    }

    setVisitor((prev) => {
      const next: VisitorProfile = {
        ...prev,
        visitorName:
          prev.visitorName === 'Pengunjung' && input.buyerName.trim()
            ? input.buyerName.trim().slice(0, 60)
            : prev.visitorName,
        pendingRequestAppIds: prev.pendingRequestAppIds.includes(app.id)
          ? prev.pendingRequestAppIds
          : [...prev.pendingRequestAppIds, app.id],
      };
      saveVisitorProfile(next);
      return next;
    });
  };

  const handleSubmitAppReview = async (
    app: AppCard,
    input: AppReviewInput
  ) => {
    const cleanRating = Math.round(Math.min(5, Math.max(1, Number(input.rating) || 5)));
    const cleanReviewer = input.reviewerName.trim().slice(0, 60) || 'Pengunjung';
    const cleanComment = input.comment.trim().slice(0, 600);

    if (usingStarterFallback) {
      const localRev: AppReview = {
        id: `rev_local_${Date.now()}`,
        appId: app.id,
        appName: app.name,
        reviewerName: cleanReviewer,
        rating: cleanRating,
        comment: cleanComment,
        isVisible: true,
        createdAtMs: Date.now(),
      };
      setFallbackReviews((prev) => [localRev, ...prev]);
    } else {
      await submitAppReviewInFirestore({
        app,
        input: {
          reviewerName: cleanReviewer,
          rating: cleanRating,
          comment: cleanComment,
        },
      });
    }

    if (visitor.visitorName === 'Pengunjung' && cleanReviewer !== 'Pengunjung') {
      updateVisitorName(cleanReviewer);
    }
  };

  const handleRedeemAccessCode = async (
    app: AppCard,
    code: string
  ): Promise<boolean> => {
    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    let valid = false;

    if (usingStarterFallback) {
      valid = fallbackGrants.some(
        (g) => g.appId === app.id && g.grantKey === cleanCode && g.isActive
      );
    } else {
      valid = await verifyAccessCodeGrant(app.id, cleanCode);
    }

    if (valid) {
      setVisitor((prev) => {
        if (prev.unlockedAppIds.includes(app.id)) return prev;
        const next: VisitorProfile = {
          ...prev,
          unlockedAppIds: [...prev.unlockedAppIds, app.id],
          pendingRequestAppIds: prev.pendingRequestAppIds.filter(
            (id) => id !== app.id
          ),
        };
        saveVisitorProfile(next);
        return next;
      });
    }
    return valid;
  };

  const handleLaunchApp = async (app: AppCard) => {
    const allowed =
      hasUnlockedAppAccess(app, visitor.unlockedAppIds, isAdminAuthorized) ||
      (selectedApp?.id === app.id && liveVisitorGrantUnlocked);
    if (!allowed) return;

    setIsRecordingOpen(true);
    const deviceLabel = detectDeviceLabel();
    const isFirstOpen = !visitor.openedAppIds.includes(app.id);
    const nowMs = Date.now();

    const updatedProfile: VisitorProfile = {
      ...visitor,
      openedAppIds: isFirstOpen
        ? [...visitor.openedAppIds, app.id]
        : visitor.openedAppIds,
    };
    setVisitor(updatedProfile);
    saveVisitorProfile(updatedProfile);

    const newLocalEntry: AccessLogEntry = {
      id: `local_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      appId: app.id,
      appName: app.name,
      visitorId: updatedProfile.visitorId,
      visitorName: updatedProfile.visitorName,
      deviceLabel,
      openedAtMs: nowMs,
    };
    const nextHistory = [newLocalEntry, ...localHistory].slice(0, 100);
    setLocalHistory(nextHistory);
    saveLocalOpenHistory(nextHistory);

    try {
      if (usingStarterFallback) {
        setStarterFallbackApps((prev) =>
          prev.map((item) =>
            item.id === app.id
              ? {
                  ...item,
                  openCount: item.openCount + 1,
                  uniqueVisitors: item.uniqueVisitors + (isFirstOpen ? 1 : 0),
                  lastOpenedAtMs: nowMs,
                }
              : item
          )
        );
      } else {
        await recordAppOpenInFirestore({
          app,
          visitorId: updatedProfile.visitorId,
          visitorName: updatedProfile.visitorName,
          deviceLabel,
          isFirstOpenByVisitor: isFirstOpen,
        });
      }
    } catch {
      // Keep optimistic local history even if network temporarily fails
    } finally {
      setIsRecordingOpen(false);
    }
  };

  const handleAdminSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const hostname =
        typeof window !== 'undefined' ? window.location.hostname : '';
      const friendlyError = formatFirebaseAuthError(err, hostname);
      if (friendlyError) {
        setAuthError(friendlyError);
      }
    }
  };

  const handleAdminSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const handleSelectSection = (section: ActiveNavSection) => {
    setActiveSection(section);
    setSelectedAppId(null);
  };

  if (showWelcome) {
    return (
      <WelcomeScreen
        initialName={visitor.visitorName}
        totalApps={publishedApps.length}
        totalOpens={totalLiveOpens}
        onEnterCatalog={handleEnterCatalogFromWelcome}
        onEnterAdmin={handleEnterAdminFromWelcome}
      />
    );
  }

  const myOpensForSelectedApp = selectedApp
    ? localHistory.filter((entry) => entry.appId === selectedApp.id).length
    : 0;

  const isSelectedAppUnlocked = selectedApp
    ? hasUnlockedAppAccess(selectedApp, visitor.unlockedAppIds, isAdminAuthorized) ||
      liveVisitorGrantUnlocked
    : false;

  const hasPendingForSelectedApp = selectedApp
    ? visitor.pendingRequestAppIds.includes(selectedApp.id)
    : false;

  return (
    <div className="min-h-screen w-full bg-[#8ea4b3] py-3 px-3 sm:py-5 sm:px-5 lg:py-6 lg:px-6 flex justify-center">
      <div className="clay-shell w-full max-w-[1400px] min-h-[calc(100vh-3rem)] rounded-[34px] p-4 sm:p-5 lg:p-6 flex gap-6">
        <Sidebar
          visitorName={visitor.visitorName}
          activeSection={activeSection}
          isAdminAuthenticated={isAdminAuthorized}
          adminEmail={authUser?.email ?? null}
          totalAppsCount={publishedApps.length}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSelectSection={handleSelectSection}
          onReturnWelcome={() => setShowWelcome(true)}
          onAdminSignOut={() => void handleAdminSignOut()}
        />

        <main className="flex-1 min-w-0 flex flex-col">
          {selectedApp ? (
            <AppDetailView
              app={selectedApp}
              visitorId={visitor.visitorId}
              visitorName={visitor.visitorName}
              myOpensForThisApp={myOpensForSelectedApp}
              isRecordingOpen={isRecordingOpen}
              isUnlocked={isSelectedAppUnlocked}
              isAdminAuthorized={isAdminAuthorized}
              hasPendingPaymentRequest={hasPendingForSelectedApp}
              reviews={visibleReviews.filter((r) => r.appId === selectedApp.id)}
              onBack={() => setSelectedAppId(null)}
              onLaunchApp={handleLaunchApp}
              onSubmitPaymentRequest={handleSubmitPaymentRequest}
              onRedeemAccessCode={handleRedeemAccessCode}
              onSubmitReview={handleSubmitAppReview}
            />
          ) : activeSection === 'admin' ? (
            <AdminDashboardView
              authLoading={authLoading}
              currentUserEmail={authUser?.email ?? null}
              isAdminAuthorized={isAdminAuthorized}
              authError={authError}
              usingStarterFallback={usingStarterFallback}
              apps={allApps}
              accessLogs={adminAccessLogs}
              accessRequests={adminAccessRequests}
              paidGrants={adminPaidGrants}
              reviews={allReviews}
              onSignInGoogle={handleAdminSignIn}
              onSignOut={handleAdminSignOut}
              onCreateApp={async (input: AppCardInput) => {
                await createAppCardInFirestore(input);
              }}
              onUpdateApp={async (appId: string, input: AppCardInput) => {
                await updateAppCardInFirestore(appId, input);
              }}
              onTogglePublish={async (appId: string, nextPublished: boolean) => {
                await toggleAppPublishInFirestore(appId, nextPublished);
              }}
              onDeleteApp={async (appId: string) => {
                await deleteAppCardInFirestore(appId);
              }}
              onApprovePaymentRequest={async (req: AccessRequest) => {
                if (usingStarterFallback) {
                  const code = generateAccessCode();
                  setFallbackRequests((prev) =>
                    prev.map((item) =>
                      item.id === req.id
                        ? { ...item, status: 'approved', accessCode: code, reviewedAtMs: Date.now() }
                        : item
                    )
                  );
                  setFallbackGrants((prev) => [
                    {
                      id: buildGrantDocId(req.appId, req.visitorId),
                      appId: req.appId,
                      appName: req.appName,
                      grantKey: req.visitorId,
                      grantType: 'visitor',
                      recipientLabel: req.buyerName,
                      isActive: true,
                      grantedAtMs: Date.now(),
                    },
                    {
                      id: buildGrantDocId(req.appId, code),
                      appId: req.appId,
                      appName: req.appName,
                      grantKey: code,
                      grantType: 'code',
                      recipientLabel: `${req.buyerName} (Kode)`,
                      isActive: true,
                      grantedAtMs: Date.now(),
                    },
                    ...prev,
                  ]);
                  return code;
                }
                return approveAccessRequestInFirestore(req);
              }}
              onRejectPaymentRequest={async (requestId: string) => {
                if (usingStarterFallback) {
                  setFallbackRequests((prev) =>
                    prev.map((item) =>
                      item.id === requestId
                        ? { ...item, status: 'rejected', reviewedAtMs: Date.now() }
                        : item
                    )
                  );
                  return;
                }
                await rejectAccessRequestInFirestore(requestId);
              }}
              onGrantManualAccess={async (params: {
                app: AppCard;
                grantKey: string;
                grantType: GrantType;
                recipientLabel: string;
              }) => {
                if (usingStarterFallback) {
                  const finalKey =
                    params.grantKey.trim() || generateAccessCode();
                  setFallbackGrants((prev) => [
                    {
                      id: buildGrantDocId(params.app.id, finalKey),
                      appId: params.app.id,
                      appName: params.app.name,
                      grantKey: finalKey,
                      grantType: params.grantType,
                      recipientLabel: params.recipientLabel || 'Pembeli',
                      isActive: true,
                      grantedAtMs: Date.now(),
                    },
                    ...prev,
                  ]);
                  return finalKey;
                }
                return grantManualPaidAccessInFirestore(params);
              }}
              onRevokeGrant={async (grantId: string) => {
                if (usingStarterFallback) {
                  setFallbackGrants((prev) => prev.filter((g) => g.id !== grantId));
                  return;
                }
                await revokePaidGrantInFirestore(grantId);
              }}
              onSeedStarterApps={seedStarterAppsToFirestore}
              onResetAllStats={async () => {
                clearLocalOpenHistory();
                setLocalHistory([]);
                setVisitor((prev) => {
                  const next: VisitorProfile = {
                    ...prev,
                    openedAppIds: [],
                  };
                  saveVisitorProfile(next);
                  return next;
                });

                if (usingStarterFallback) {
                  const resetCount = starterFallbackApps.length;
                  const deletedRevs = fallbackReviews.length;
                  setStarterFallbackApps((prev) =>
                    prev.map((app) => ({
                      ...app,
                      openCount: 0,
                      uniqueVisitors: 0,
                      lastOpenedAtMs: undefined,
                    }))
                  );
                  setFallbackReviews([]);
                  return {
                    resetAppsCount: resetCount,
                    deletedReviewsCount: deletedRevs,
                    deletedLogsCount: 0,
                  };
                }

                return resetAllCatalogMetricsInFirestore();
              }}
              onToggleReviewVisibility={async (reviewId: string, nextVisible: boolean) => {
                if (usingStarterFallback) {
                  setFallbackReviews((prev) =>
                    prev.map((r) =>
                      r.id === reviewId ? { ...r, isVisible: nextVisible } : r
                    )
                  );
                  return;
                }
                await toggleReviewVisibilityInFirestore(reviewId, nextVisible);
              }}
              onDeleteReview={async (reviewId: string) => {
                if (usingStarterFallback) {
                  setFallbackReviews((prev) => prev.filter((r) => r.id !== reviewId));
                  return;
                }
                await deleteAppReviewInFirestore(reviewId);
              }}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
            />
          ) : activeSection === 'history' ? (
            <VisitorHistoryView
              visitorName={visitor.visitorName}
              localHistory={localHistory}
              apps={publishedApps}
              onSelectApp={(app) => setSelectedAppId(app.id)}
              onGoToCatalog={() => setActiveSection('catalog')}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
            />
          ) : (
            <CatalogView
              mode={activeSection === 'popular' ? 'popular' : 'catalog'}
              visitorName={visitor.visitorName}
              apps={visibleCatalogApps}
              reviews={visibleReviews}
              unlockedAppIds={visitor.unlockedAppIds}
              isAdminAuthorized={isAdminAuthorized}
              allPublishedCount={publishedApps.length}
              totalLiveOpens={totalLiveOpens}
              loading={appsLoading}
              searchQuery={searchQuery}
              selectedCategory={selectedCategory}
              pricingFilter={pricingFilter}
              sortBy={activeSection === 'popular' ? 'popular' : sortBy}
              onSearchChange={setSearchQuery}
              onCategoryChange={setSelectedCategory}
              onPricingFilterChange={setPricingFilter}
              onSortChange={setSortBy}
              onSelectApp={(app) => setSelectedAppId(app.id)}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onOpenWelcome={() => setShowWelcome(true)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
