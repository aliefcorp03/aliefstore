import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { STARTER_APPS } from '../data/starterApps';
import type {
  AccessLogEntry,
  AccessRequest,
  AccessRequestInput,
  ActivityActorRole,
  ActivityEventType,
  ActivityLogEntry,
  AppCard,
  AppCardInput,
  AppReview,
  AppReviewInput,
  GrantType,
  PaidGrant,
  PricingType,
} from '../types/app';
import {
  buildGrantDocId,
  generateAccessCode,
  normalizeAppId,
} from '../utils/analytics';

function toMillis(value: unknown, fallback = Date.now()): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return fallback;
}

function mapAppDoc(id: string, data: DocumentData): AppCard {
  const pricingType: PricingType = data.pricingType === 'paid' ? 'paid' : 'free';
  return {
    id,
    name: String(data.name ?? ''),
    shortDescription: String(data.shortDescription ?? ''),
    fullDescription: String(data.fullDescription ?? ''),
    category: data.category ?? 'Produktivitas',
    developer: String(data.developer ?? ''),
    targetUrl: String(data.targetUrl ?? ''),
    iconPreset: data.iconPreset ?? 'productivity',
    customIconUrl: String(data.customIconUrl ?? ''),
    accentTone: data.accentTone ?? 'teal',
    version: String(data.version ?? '1.0.0'),
    platform: String(data.platform ?? 'Web App'),
    rating: typeof data.rating === 'number' ? data.rating : 4.8,
    features: Array.isArray(data.features)
      ? data.features.filter((f): f is string => typeof f === 'string').slice(0, 8)
      : [],
    pricingType,
    priceLabel:
      typeof data.priceLabel === 'string' && data.priceLabel.trim()
        ? data.priceLabel.trim()
        : pricingType === 'paid'
        ? 'Berbayar'
        : 'Gratis',
    paymentMethods: typeof data.paymentMethods === 'string' ? data.paymentMethods : '',
    paymentInstructions:
      typeof data.paymentInstructions === 'string' ? data.paymentInstructions : '',
    paymentContact: typeof data.paymentContact === 'string' ? data.paymentContact : '',
    isPublished: Boolean(data.isPublished),
    isFeatured: Boolean(data.isFeatured),
    openCount: typeof data.openCount === 'number' ? data.openCount : 0,
    uniqueVisitors: typeof data.uniqueVisitors === 'number' ? data.uniqueVisitors : 0,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
    lastOpenedAtMs: data.lastOpenedAt ? toMillis(data.lastOpenedAt) : undefined,
  };
}

function mapAccessLogDoc(id: string, data: DocumentData): AccessLogEntry {
  const loc =
    typeof data.locationLabel === 'string' && data.locationLabel.trim()
      ? data.locationLabel.trim()
      : undefined;
  return {
    id,
    appId: String(data.appId ?? ''),
    appName: String(data.appName ?? ''),
    visitorId: String(data.visitorId ?? ''),
    visitorName: String(data.visitorName ?? 'Pengunjung'),
    deviceLabel: String(data.deviceLabel ?? 'Web · Desktop'),
    locationLabel: loc,
    openedAtMs: toMillis(data.openedAt),
  };
}

function mapActivityLogDoc(id: string, data: DocumentData): ActivityLogEntry {
  const eventType: ActivityEventType =
    data.eventType === 'open_app' ||
    data.eventType === 'admin_login' ||
    data.eventType === 'admin_manage'
      ? data.eventType
      : 'enter_app';
  const actorRole: ActivityActorRole =
    data.actorRole === 'admin' ? 'admin' : 'visitor';
  const loc =
    typeof data.locationLabel === 'string' && data.locationLabel.trim()
      ? data.locationLabel.trim()
      : undefined;
  return {
    id,
    eventType,
    actorName: String(data.actorName ?? 'Pengunjung'),
    actorRole,
    actorIdentifier: String(data.actorIdentifier ?? ''),
    actionSummary: String(data.actionSummary ?? ''),
    targetName: String(data.targetName ?? ''),
    deviceLabel: String(data.deviceLabel ?? 'Web · Desktop'),
    locationLabel: loc,
    createdAtMs: toMillis(data.createdAt),
  };
}

function mapAccessRequestDoc(id: string, data: DocumentData): AccessRequest {
  return {
    id,
    appId: String(data.appId ?? ''),
    appName: String(data.appName ?? ''),
    visitorId: String(data.visitorId ?? ''),
    buyerName: String(data.buyerName ?? ''),
    buyerContact: String(data.buyerContact ?? ''),
    paymentMethod: String(data.paymentMethod ?? ''),
    paymentNote: String(data.paymentNote ?? ''),
    status:
      data.status === 'approved' || data.status === 'rejected'
        ? data.status
        : 'pending',
    accessCode: typeof data.accessCode === 'string' ? data.accessCode : undefined,
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
    createdAtMs: toMillis(data.createdAt),
    reviewedAtMs: data.reviewedAt ? toMillis(data.reviewedAt) : undefined,
  };
}

function mapPaidGrantDoc(id: string, data: DocumentData): PaidGrant {
  return {
    id,
    appId: String(data.appId ?? ''),
    appName: String(data.appName ?? ''),
    grantKey: String(data.grantKey ?? ''),
    grantType: data.grantType === 'code' ? 'code' : 'visitor',
    recipientLabel: String(data.recipientLabel ?? ''),
    isActive: Boolean(data.isActive),
    grantedAtMs: toMillis(data.grantedAt),
  };
}

function mapAppReviewDoc(id: string, data: DocumentData): AppReview {
  return {
    id,
    appId: String(data.appId ?? ''),
    appName: String(data.appName ?? ''),
    reviewerName: String(data.reviewerName ?? 'Pengunjung'),
    rating: typeof data.rating === 'number' ? data.rating : 5,
    comment: String(data.comment ?? ''),
    isVisible: Boolean(data.isVisible),
    createdAtMs: toMillis(data.createdAt),
  };
}

/**
 * Real-time subscription to apps collection.
 * Visitors query strictly with where('isPublished', '==', true) to satisfy Firestore list rules.
 * Bootstrapped Admin queries all apps (published + drafts).
 */
export function subscribeToApps(
  isAdmin: boolean,
  onData: (apps: AppCard[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'apps';
  const appsRef = collection(db, path);
  const q = isAdmin ? query(appsRef) : query(appsRef, where('isPublished', '==', true));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => mapAppDoc(docSnap.id, docSnap.data()));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

/**
 * Real-time subscription to accessLogs (strictly for verified Admin users).
 */
export function subscribeToAccessLogs(
  onData: (logs: AccessLogEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'accessLogs';
  const logsQuery = query(
    collection(db, path),
    orderBy('openedAt', 'desc'),
    limit(250)
  );

  return onSnapshot(
    logsQuery,
    (snapshot) => {
      const entries = snapshot.docs.map((docSnap) =>
        mapAccessLogDoc(docSnap.id, docSnap.data())
      );
      onData(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

/**
 * Real-time subscription to /activityLogs (strictly Admin-only) tracking
 * who enters the app and who logs in / manages apps with full names.
 */
export function subscribeToActivityLogs(
  onData: (logs: ActivityLogEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'activityLogs';
  const activityQuery = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(250)
  );

  return onSnapshot(
    activityQuery,
    (snapshot) => {
      const entries = snapshot.docs.map((docSnap) =>
        mapActivityLogDoc(docSnap.id, docSnap.data())
      );
      onData(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

/**
 * Records an app-entry, admin-login, or admin-management event in /activityLogs.
 */
export async function recordActivityLogInFirestore(params: {
  eventType: ActivityEventType;
  actorName: string;
  actorRole: ActivityActorRole;
  actorIdentifier: string;
  actionSummary: string;
  targetName?: string;
  deviceLabel: string;
  locationLabel?: string;
}): Promise<string> {
  const logId = `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `activityLogs/${logId}`;
  const cleanName = params.actorName.trim().slice(0, 80);
  const safeName = cleanName.length >= 2 ? cleanName : 'Pengunjung';
  const cleanId = params.actorIdentifier.trim().slice(0, 120);
  const safeId = cleanId.length >= 4 ? cleanId : 'visitor_unknown';
  const safeLocation = (params.locationLabel ?? '').trim().slice(0, 100);

  try {
    await setDoc(doc(db, 'activityLogs', logId), {
      eventType: params.eventType,
      actorName: safeName,
      actorRole: params.actorRole,
      actorIdentifier: safeId,
      actionSummary: params.actionSummary.trim().slice(0, 160) || 'Masuk aplikasi',
      targetName: (params.targetName ?? '').trim().slice(0, 100),
      deviceLabel: (params.deviceLabel.trim() || 'Web · Desktop').slice(0, 60),
      ...(safeLocation ? { locationLabel: safeLocation } : {}),
      createdAt: serverTimestamp(),
    });
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Real-time subscription to appRatings & user comments (/appReviews).
 * Visitors query strictly with where('isVisible', '==', true) and sort client-side
 * to avoid requiring a composite Firestore index.
 */
export function subscribeToAppReviews(
  isAdmin: boolean,
  onData: (reviews: AppReview[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'appReviews';
  const reviewsRef = collection(db, path);
  const q = isAdmin
    ? query(reviewsRef, limit(250))
    : query(reviewsRef, where('isVisible', '==', true), limit(250));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) => mapAppReviewDoc(docSnap.id, docSnap.data()))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

/**
 * Submits a visitor star rating (1..5 integer) and comment for a published app.
 */
export async function submitAppReviewInFirestore(params: {
  app: AppCard;
  input: AppReviewInput;
}): Promise<string> {
  const { app, input } = params;
  const reviewId = `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `appReviews/${reviewId}`;
  const cleanRating = Math.round(Math.min(5, Math.max(1, Number(input.rating) || 5)));

  try {
    await setDoc(doc(db, 'appReviews', reviewId), {
      appId: app.id.slice(0, 64),
      appName: app.name.trim().slice(0, 80) || 'Aplikasi',
      reviewerName: input.reviewerName.trim().slice(0, 60) || 'Pengunjung',
      rating: cleanRating,
      comment: input.comment.trim().slice(0, 600),
      isVisible: true,
      createdAt: serverTimestamp(),
    });
    return reviewId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleReviewVisibilityInFirestore(
  reviewId: string,
  isVisible: boolean
): Promise<void> {
  const path = `appReviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'appReviews', reviewId), {
      isVisible,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAppReviewInFirestore(reviewId: string): Promise<void> {
  const path = `appReviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'appReviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Real-time subscription to buyer payment requests (strictly Admin-only).
 */
export function subscribeToAccessRequests(
  onData: (requests: AccessRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'accessRequests';
  const reqQuery = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(200)
  );

  return onSnapshot(
    reqQuery,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        mapAccessRequestDoc(docSnap.id, docSnap.data())
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

/**
 * Real-time subscription to active paid access grants (strictly Admin-only).
 */
export function subscribeToPaidGrants(
  onData: (grants: PaidGrant[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'paidGrants';
  const grantsQuery = query(
    collection(db, path),
    orderBy('grantedAt', 'desc'),
    limit(250)
  );

  return onSnapshot(
    grantsQuery,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        mapPaidGrantDoc(docSnap.id, docSnap.data())
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

/**
 * Real-time single-document listener checking whether Admin has granted this visitorId
 * access to a specific paid app. Zero list queries, zero PII exposed.
 */
export function subscribeToVisitorPaidGrant(
  appId: string,
  visitorId: string,
  onGrantState: (isUnlocked: boolean) => void
): Unsubscribe {
  const grantId = buildGrantDocId(appId, visitorId);
  const path = `paidGrants/${grantId}`;
  return onSnapshot(
    doc(db, 'paidGrants', grantId),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        onGrantState(Boolean(data.isActive) && data.appId === appId);
      } else {
        onGrantState(false);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        onGrantState(false);
      }
    }
  );
}

/**
 * Verifies an Admin-issued unlock code (e.g. ALIEF-7K9M2P) for a specific paid app.
 */
export async function verifyAccessCodeGrant(
  appId: string,
  rawCode: string
): Promise<boolean> {
  const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 4 || cleanCode.length > 64) return false;

  const grantId = buildGrantDocId(appId, cleanCode);
  const path = `paidGrants/${grantId}`;
  try {
    const snap = await getDoc(doc(db, 'paidGrants', grantId));
    if (!snap.exists()) return false;
    const data = snap.data();
    return Boolean(data.isActive) && data.appId === appId;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Submits a buyer payment confirmation request for a paid app.
 */
export async function submitAccessRequestInFirestore(params: {
  app: AppCard;
  visitorId: string;
  input: AccessRequestInput;
}): Promise<string> {
  const { app, visitorId, input } = params;
  const reqId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `accessRequests/${reqId}`;

  try {
    await setDoc(doc(db, 'accessRequests', reqId), {
      appId: app.id.slice(0, 64),
      appName: app.name.trim().slice(0, 80) || 'Aplikasi',
      visitorId: visitorId.slice(0, 64),
      buyerName: input.buyerName.trim().slice(0, 80),
      buyerContact: input.buyerContact.trim().slice(0, 120),
      paymentMethod: input.paymentMethod.trim().slice(0, 80),
      paymentNote: input.paymentNote.trim().slice(0, 400),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return reqId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Admin approves a buyer payment request, atomically updating the request status,
 * unlocking the buyer's browser visitorId, and generating a cross-device access code.
 */
export async function approveAccessRequestInFirestore(
  request: AccessRequest,
  adminNote = ''
): Promise<string> {
  const accessCode = generateAccessCode();
  const visitorGrantId = buildGrantDocId(request.appId, request.visitorId);
  const codeGrantId = buildGrantDocId(request.appId, accessCode);
  const path = `accessRequests/${request.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'accessRequests', request.id), {
      status: 'approved',
      accessCode,
      adminNote: adminNote.trim().slice(0, 300),
      reviewedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'paidGrants', visitorGrantId), {
      appId: request.appId.slice(0, 64),
      appName: request.appName.trim().slice(0, 80),
      grantKey: request.visitorId.slice(0, 64),
      grantType: 'visitor',
      recipientLabel: request.buyerName.trim().slice(0, 80),
      isActive: true,
      grantedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'paidGrants', codeGrantId), {
      appId: request.appId.slice(0, 64),
      appName: request.appName.trim().slice(0, 80),
      grantKey: accessCode,
      grantType: 'code',
      recipientLabel: `${request.buyerName.trim().slice(0, 60)} (Kode)`,
      isActive: true,
      grantedAt: serverTimestamp(),
    });

    await batch.commit();
    return accessCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function rejectAccessRequestInFirestore(
  requestId: string,
  adminNote = ''
): Promise<void> {
  const path = `accessRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'accessRequests', requestId), {
      status: 'rejected',
      adminNote: adminNote.trim().slice(0, 300),
      reviewedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function grantManualPaidAccessInFirestore(params: {
  app: AppCard;
  grantKey: string;
  grantType: GrantType;
  recipientLabel: string;
}): Promise<string> {
  const cleanKey =
    params.grantType === 'code'
      ? params.grantKey.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
      : params.grantKey.trim().replace(/[^a-zA-Z0-9_-]/g, '');

  const finalKey = cleanKey.length >= 4 ? cleanKey.slice(0, 64) : generateAccessCode();
  const grantId = buildGrantDocId(params.app.id, finalKey);
  const path = `paidGrants/${grantId}`;

  try {
    await setDoc(doc(db, 'paidGrants', grantId), {
      appId: params.app.id.slice(0, 64),
      appName: params.app.name.trim().slice(0, 80),
      grantKey: finalKey,
      grantType: params.grantType,
      recipientLabel: (params.recipientLabel.trim() || 'Pembeli Terverifikasi').slice(0, 80),
      isActive: true,
      grantedAt: serverTimestamp(),
    });
    return finalKey;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokePaidGrantInFirestore(grantId: string): Promise<void> {
  const path = `paidGrants/${grantId}`;
  try {
    await deleteDoc(doc(db, 'paidGrants', grantId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Atomically logs a visitor app launch and increments real-time openCount / uniqueVisitors,
 * while also appending a unified entry to /activityLogs.
 */
export async function recordAppOpenInFirestore(params: {
  app: AppCard;
  visitorId: string;
  visitorName: string;
  actorRole?: ActivityActorRole;
  actorIdentifier?: string;
  deviceLabel: string;
  locationLabel?: string;
  isFirstOpenByVisitor: boolean;
}): Promise<string> {
  const {
    app,
    visitorId,
    visitorName,
    actorRole = 'visitor',
    actorIdentifier,
    deviceLabel,
    locationLabel,
    isFirstOpenByVisitor,
  } = params;
  const logId = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const actId = `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const appRef = doc(db, 'apps', app.id);
  const logRef = doc(db, 'accessLogs', logId);
  const actRef = doc(db, 'activityLogs', actId);

  const safeName = (visitorName.trim() || 'Pengunjung').slice(0, 60);
  const safeDevice = (deviceLabel.trim() || 'Web · Desktop').slice(0, 60);
  const safeIdentifier = (actorIdentifier?.trim() || visitorId).slice(0, 120);
  const safeLocation = (locationLabel ?? '').trim().slice(0, 100);

  try {
    const batch = writeBatch(db);
    batch.set(logRef, {
      appId: app.id.slice(0, 64),
      appName: app.name.trim().slice(0, 80) || 'Aplikasi',
      visitorId: visitorId.slice(0, 64),
      visitorName: safeName,
      deviceLabel: safeDevice,
      ...(safeLocation ? { locationLabel: safeLocation } : {}),
      openedAt: serverTimestamp(),
    });

    batch.set(actRef, {
      eventType: 'open_app',
      actorName: safeName.length >= 2 ? safeName : 'Pengunjung',
      actorRole,
      actorIdentifier: safeIdentifier.length >= 4 ? safeIdentifier : visitorId.slice(0, 64),
      actionSummary: `Membuka aplikasi "${app.name.trim().slice(0, 80) || 'Aplikasi'}"`,
      targetName: app.name.trim().slice(0, 100),
      deviceLabel: safeDevice,
      ...(safeLocation ? { locationLabel: safeLocation } : {}),
      createdAt: serverTimestamp(),
    });

    batch.update(appRef, {
      openCount: increment(1),
      uniqueVisitors: increment(isFirstOpenByVisitor ? 1 : 0),
      lastOpenedAt: serverTimestamp(),
    });

    await batch.commit();
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `apps/${app.id}`);
  }
}

function sanitizeInputPayload(input: AppCardInput) {
  const isPaid = input.pricingType === 'paid';
  return {
    name: input.name.trim().slice(0, 80),
    shortDescription: input.shortDescription.trim().slice(0, 180),
    fullDescription: input.fullDescription.trim().slice(0, 2000),
    category: input.category,
    developer: input.developer.trim().slice(0, 80),
    targetUrl: input.targetUrl.trim().slice(0, 500),
    iconPreset: input.iconPreset,
    customIconUrl: input.customIconUrl.trim().slice(0, 500),
    accentTone: input.accentTone,
    version: input.version.trim().slice(0, 24),
    platform: input.platform.trim().slice(0, 40),
    rating: Math.min(5, Math.max(1, Number(input.rating) || 4.8)),
    features: input.features
      .map((f) => f.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 8),
    pricingType: isPaid ? ('paid' as const) : ('free' as const),
    priceLabel: isPaid ? input.priceLabel.trim().slice(0, 40) : 'Gratis',
    paymentMethods: isPaid ? input.paymentMethods.trim().slice(0, 300) : '',
    paymentInstructions: isPaid ? input.paymentInstructions.trim().slice(0, 1000) : '',
    paymentContact: isPaid ? input.paymentContact.trim().slice(0, 200) : '',
    isPublished: Boolean(input.isPublished),
    isFeatured: Boolean(input.isFeatured),
  };
}

export async function createAppCardInFirestore(input: AppCardInput): Promise<string> {
  const id = normalizeAppId(input.name);
  const path = `apps/${id}`;
  try {
    await setDoc(doc(db, 'apps', id), {
      ...sanitizeInputPayload(input),
      openCount: 0,
      uniqueVisitors: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAppCardInFirestore(
  appId: string,
  input: AppCardInput
): Promise<void> {
  const path = `apps/${appId}`;
  try {
    await updateDoc(doc(db, 'apps', appId), {
      ...sanitizeInputPayload(input),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleAppPublishInFirestore(
  appId: string,
  isPublished: boolean
): Promise<void> {
  const path = `apps/${appId}`;
  try {
    await updateDoc(doc(db, 'apps', appId), {
      isPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAppCardInFirestore(appId: string): Promise<void> {
  const path = `apps/${appId}`;
  try {
    await deleteDoc(doc(db, 'apps', appId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterAppsToFirestore(): Promise<void> {
  const path = 'apps';
  try {
    const batch = writeBatch(db);
    for (const app of STARTER_APPS) {
      batch.set(doc(db, 'apps', app.id), {
        name: app.name,
        shortDescription: app.shortDescription,
        fullDescription: app.fullDescription,
        category: app.category,
        developer: app.developer,
        targetUrl: app.targetUrl,
        iconPreset: app.iconPreset,
        customIconUrl: app.customIconUrl,
        accentTone: app.accentTone,
        version: app.version,
        platform: app.platform,
        rating: app.rating,
        features: app.features,
        pricingType: app.pricingType,
        priceLabel: app.priceLabel,
        paymentMethods: app.paymentMethods,
        paymentInstructions: app.paymentInstructions,
        paymentContact: app.paymentContact,
        isPublished: app.isPublished,
        isFeatured: app.isFeatured,
        openCount: app.openCount,
        uniqueVisitors: app.uniqueVisitors,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Resets all catalog open counters, deletes all user reviews & access logs in Firestore
 * so ratings, comments, stars, and open statistics start completely fresh from 0.
 */
export async function resetAllCatalogMetricsInFirestore(): Promise<{
  resetAppsCount: number;
  deletedReviewsCount: number;
  deletedLogsCount: number;
}> {
  let resetAppsCount = 0;
  let deletedReviewsCount = 0;
  let deletedLogsCount = 0;

  try {
    const [appsSnap, reviewsSnap, logsSnap, activitySnap] = await Promise.all([
      getDocs(collection(db, 'apps')),
      getDocs(collection(db, 'appReviews')),
      getDocs(collection(db, 'accessLogs')),
      getDocs(collection(db, 'activityLogs')),
    ]);

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    for (const appDoc of appsSnap.docs) {
      resetAppsCount += 1;
      ops.push((batch) => {
        batch.update(appDoc.ref, {
          openCount: 0,
          uniqueVisitors: 0,
          lastOpenedAt: deleteField(),
          updatedAt: serverTimestamp(),
        });
      });
    }

    for (const revDoc of reviewsSnap.docs) {
      deletedReviewsCount += 1;
      ops.push((batch) => {
        batch.delete(revDoc.ref);
      });
    }

    for (const logDoc of logsSnap.docs) {
      deletedLogsCount += 1;
      ops.push((batch) => {
        batch.delete(logDoc.ref);
      });
    }

    for (const actDoc of activitySnap.docs) {
      deletedLogsCount += 1;
      ops.push((batch) => {
        batch.delete(actDoc.ref);
      });
    }

    const CHUNK_SIZE = 400;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const applyOp of ops.slice(i, i + CHUNK_SIZE)) {
        applyOp(batch);
      }
      await batch.commit();
    }

    return { resetAppsCount, deletedReviewsCount, deletedLogsCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'apps');
  }
}
