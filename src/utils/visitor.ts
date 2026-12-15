import type { AccessLogEntry, VisitorProfile } from '../types/app';
import {
  deriveFallbackLocationLabel,
  formatLocationFromGeoResponse,
} from './analytics';

const VISITOR_STORAGE_KEY = 'katalog_hub_visitor_v1';
const LOCAL_HISTORY_KEY = 'katalog_hub_local_history_v1';
const SESSION_GEO_KEY = 'alief_store_geo_v1';

let cachedLocationLabel: string | null = null;
let inFlightLocationPromise: Promise<string> | null = null;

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

async function fetchJsonWithTimeout(url: string, timeoutMs = 2200): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export function getCachedVisitorLocationLabel(): string {
  if (cachedLocationLabel) return cachedLocationLabel;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const saved = sessionStorage.getItem(SESSION_GEO_KEY);
      if (saved && saved.trim()) {
        cachedLocationLabel = saved.trim().slice(0, 100);
        return cachedLocationLabel;
      }
    }
  } catch {
    // Ignore restricted sessionStorage access
  }
  const tz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : '';
  return deriveFallbackLocationLabel(tz);
}

/**
 * Resolves the visitor's approximate city/region/country via public HTTPS IP geolocation
 * (cached per browser session), falling back cleanly to regional timezone if blocked/offline.
 */
export async function resolveVisitorLocationLabel(): Promise<string> {
  if (cachedLocationLabel) return cachedLocationLabel;

  try {
    if (typeof sessionStorage !== 'undefined') {
      const saved = sessionStorage.getItem(SESSION_GEO_KEY);
      if (saved && saved.trim()) {
        cachedLocationLabel = saved.trim().slice(0, 100);
        return cachedLocationLabel;
      }
    }
  } catch {
    // Ignore storage access errors
  }

  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return 'Lokasi tidak diketahui';
  }

  if (inFlightLocationPromise) {
    return inFlightLocationPromise;
  }

  inFlightLocationPromise = (async () => {
    try {
      const primary = (await fetchJsonWithTimeout('https://ipwho.is/')) as
        | (Record<string, unknown> & { success?: boolean })
        | null;
      if (primary && primary.success !== false) {
        const formatted = formatLocationFromGeoResponse({
          city: typeof primary.city === 'string' ? primary.city : undefined,
          region: typeof primary.region === 'string' ? primary.region : undefined,
          country: typeof primary.country === 'string' ? primary.country : undefined,
        });
        if (formatted) {
          cachedLocationLabel = formatted;
          try {
            sessionStorage.setItem(SESSION_GEO_KEY, formatted);
          } catch {
            // Ignore storage errors
          }
          return formatted;
        }
      }

      const secondary = (await fetchJsonWithTimeout(
        'https://freeipapi.com/api/json'
      )) as Record<string, unknown> | null;
      if (secondary) {
        const formatted = formatLocationFromGeoResponse({
          cityName:
            typeof secondary.cityName === 'string' ? secondary.cityName : undefined,
          regionName:
            typeof secondary.regionName === 'string'
              ? secondary.regionName
              : undefined,
          countryName:
            typeof secondary.countryName === 'string'
              ? secondary.countryName
              : undefined,
        });
        if (formatted) {
          cachedLocationLabel = formatted;
          try {
            sessionStorage.setItem(SESSION_GEO_KEY, formatted);
          } catch {
            // Ignore storage errors
          }
          return formatted;
        }
      }
    } catch {
      // Fall back to timezone below
    }

    const tz =
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : '';
    const fallback = deriveFallbackLocationLabel(tz);
    cachedLocationLabel = fallback;
    return fallback;
  })();

  try {
    return await inFlightLocationPromise;
  } finally {
    inFlightLocationPromise = null;
  }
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
