import type { AccessLogEntry, VisitorProfile } from '../types/app';

const VISITOR_STORAGE_KEY = 'katalog_hub_visitor_v1';
const LOCAL_HISTORY_KEY = 'katalog_hub_local_history_v1';

function generateVisitorId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `vis_${ts}_${rand}`;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web · Desktop';
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';
  return `${browser} · ${isMobile ? 'Mobile' : 'Desktop'}`;
}

export function loadVisitorProfile(): VisitorProfile {
  try {
    const raw = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<VisitorProfile>;
      if (
        typeof parsed.visitorId === 'string' &&
        /^[a-zA-Z0-9_-]{4,64}$/.test(parsed.visitorId)
      ) {
        return {
          visitorId: parsed.visitorId,
          visitorName:
            typeof parsed.visitorName === 'string' && parsed.visitorName.trim()
              ? parsed.visitorName.trim().slice(0, 60)
              : 'Pengunjung',
          openedAppIds: Array.isArray(parsed.openedAppIds)
            ? parsed.openedAppIds.filter((id): id is string => typeof id === 'string')
            : [],
          unlockedAppIds: Array.isArray(parsed.unlockedAppIds)
            ? parsed.unlockedAppIds.filter((id): id is string => typeof id === 'string')
            : [],
          pendingRequestAppIds: Array.isArray(parsed.pendingRequestAppIds)
            ? parsed.pendingRequestAppIds.filter(
                (id): id is string => typeof id === 'string'
              )
            : [],
        };
      }
    }
  } catch {
    // Ignore storage read errors in restricted sandboxes
  }

  const fresh: VisitorProfile = {
    visitorId: generateVisitorId(),
    visitorName: 'Pengunjung',
    openedAppIds: [],
    unlockedAppIds: [],
    pendingRequestAppIds: [],
  };
  saveVisitorProfile(fresh);
  return fresh;
}

export function saveVisitorProfile(profile: VisitorProfile): void {
  try {
    localStorage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage write errors
  }
}

export function loadLocalOpenHistory(): AccessLogEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, 100);
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

export function saveLocalOpenHistory(entries: AccessLogEntry[]): void {
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(entries.slice(0, 100)));
  } catch {
    // Ignore storage write errors
  }
}

export function clearLocalOpenHistory(): void {
  try {
    localStorage.removeItem(LOCAL_HISTORY_KEY);
  } catch {
    // Ignore storage errors
  }
}
