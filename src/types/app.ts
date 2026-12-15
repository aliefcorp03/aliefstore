export type AppCategory =
  | 'Produktivitas'
  | 'Keuangan'
  | 'Kreatif'
  | 'Edukasi'
  | 'Utilitas'
  | 'Hiburan';

export type IconPreset =
  | 'productivity'
  | 'finance'
  | 'creative'
  | 'education'
  | 'utility'
  | 'entertainment'
  | 'rocket'
  | 'gamepad'
  | 'music'
  | 'camera'
  | 'code'
  | 'shopping'
  | 'shield'
  | 'sparkles'
  | 'globe'
  | 'custom';

export type AccentTone =
  | 'teal'
  | 'slate'
  | 'ice'
  | 'lavender'
  | 'mint'
  | 'peach'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'coral';

export type PricingType = 'free' | 'paid';

export type PricingFilter = 'all' | 'free' | 'paid';

export type AccessRequestStatus = 'pending' | 'approved' | 'rejected';

export type GrantType = 'visitor' | 'code';

export const APP_CATEGORIES: readonly AppCategory[] = [
  'Produktivitas',
  'Keuangan',
  'Kreatif',
  'Edukasi',
  'Utilitas',
  'Hiburan',
] as const;

export const ICON_PRESETS: readonly IconPreset[] = [
  'productivity',
  'finance',
  'creative',
  'education',
  'utility',
  'entertainment',
  'rocket',
  'gamepad',
  'music',
  'camera',
  'code',
  'shopping',
  'shield',
  'sparkles',
  'globe',
  'custom',
] as const;

export const ACCENT_TONES: readonly AccentTone[] = [
  'teal',
  'slate',
  'ice',
  'lavender',
  'mint',
  'peach',
  'amber',
  'rose',
  'sky',
  'coral',
] as const;

export const PRICING_TYPES: readonly PricingType[] = ['free', 'paid'] as const;

export interface AppCard {
  id: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  category: AppCategory;
  developer: string;
  targetUrl: string;
  iconPreset: IconPreset;
  customIconUrl: string;
  accentTone: AccentTone;
  version: string;
  platform: string;
  rating: number;
  features: string[];
  pricingType: PricingType;
  priceLabel: string;
  paymentMethods: string;
  paymentInstructions: string;
  paymentContact: string;
  isPublished: boolean;
  isFeatured: boolean;
  openCount: number;
  uniqueVisitors: number;
  createdAtMs: number;
  updatedAtMs: number;
  lastOpenedAtMs?: number;
}

export interface AppCardInput {
  name: string;
  shortDescription: string;
  fullDescription: string;
  category: AppCategory;
  developer: string;
  targetUrl: string;
  iconPreset: IconPreset;
  customIconUrl: string;
  accentTone: AccentTone;
  version: string;
  platform: string;
  rating: number;
  features: string[];
  pricingType: PricingType;
  priceLabel: string;
  paymentMethods: string;
  paymentInstructions: string;
  paymentContact: string;
  isPublished: boolean;
  isFeatured: boolean;
}

export interface AccessLogEntry {
  id: string;
  appId: string;
  appName: string;
  visitorId: string;
  visitorName: string;
  deviceLabel: string;
  locationLabel?: string;
  openedAtMs: number;
}

export type ActivityEventType =
  | 'enter_app'
  | 'open_app'
  | 'admin_login'
  | 'admin_manage';

export type ActivityActorRole = 'visitor' | 'admin';

export interface ActivityLogEntry {
  id: string;
  eventType: ActivityEventType;
  actorName: string;
  actorRole: ActivityActorRole;
  actorIdentifier: string;
  actionSummary: string;
  targetName: string;
  deviceLabel: string;
  locationLabel?: string;
  createdAtMs: number;
}

export interface AccessRequest {
  id: string;
  appId: string;
  appName: string;
  visitorId: string;
  buyerName: string;
  buyerContact: string;
  paymentMethod: string;
  paymentNote: string;
  status: AccessRequestStatus;
  accessCode?: string;
  adminNote?: string;
  createdAtMs: number;
  reviewedAtMs?: number;
}

export interface AccessRequestInput {
  buyerName: string;
  buyerContact: string;
  paymentMethod: string;
  paymentNote: string;
}

export interface PaidGrant {
  id: string;
  appId: string;
  appName: string;
  grantKey: string;
  grantType: GrantType;
  recipientLabel: string;
  isActive: boolean;
  grantedAtMs: number;
}

export interface VisitorProfile {
  visitorId: string;
  visitorName: string;
  openedAppIds: string[];
  unlockedAppIds: string[];
  pendingRequestAppIds: string[];
}

export interface VisitorAppBreakdown {
  appId: string;
  appName: string;
  count: number;
}

export interface VisitorSummary {
  visitorId: string;
  visitorName: string;
  deviceLabel: string;
  locationLabel?: string;
  totalOpens: number;
  uniqueAppsCount: number;
  lastOpenedAtMs: number;
  perAppCounts: VisitorAppBreakdown[];
}

export interface DailyOpenPoint {
  dateKey: string;
  label: string;
  count: number;
}

export interface AppUsageShare {
  appId: string;
  appName: string;
  openCount: number;
  percentage: number;
  color: string;
}

export interface AppReview {
  id: string;
  appId: string;
  appName: string;
  reviewerName: string;
  rating: number;
  comment: string;
  isVisible: boolean;
  createdAtMs: number;
}

export interface AppReviewInput {
  reviewerName: string;
  rating: number;
  comment: string;
}

export interface ReviewDistributionItem {
  stars: 1 | 2 | 3 | 4 | 5;
  count: number;
  percentage: number;
}

export interface ReviewStats {
  averageRating: number;
  totalReviews: number;
  hasUserReviews: boolean;
  distribution: ReviewDistributionItem[];
}

export type ActiveNavSection = 'catalog' | 'popular' | 'history' | 'admin';
