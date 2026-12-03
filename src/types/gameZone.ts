export type GameZoneCategoryKey =
  | 'racing'
  | 'action'
  | 'shooting'
  | 'puzzle'
  | 'sports'
  | 'arcade'
  | 'multiplayer'
  | 'adventure'
  | 'strategy'
  | 'kids';

export type GameZoneProviderKey = 'gamedistribution' | 'playgama' | 'itchio';

export interface GameZoneCategoryMeta {
  id: GameZoneCategoryKey;
  labelEn: string;
  labelBn: string;
}

export const GAME_ZONE_CATEGORY_LIST: GameZoneCategoryMeta[] = [
  { id: 'racing', labelEn: 'Racing', labelBn: 'রেসিং' },
  { id: 'action', labelEn: 'Action', labelBn: 'অ্যাকশন' },
  { id: 'shooting', labelEn: 'Shooting', labelBn: 'শুটিং' },
  { id: 'puzzle', labelEn: 'Puzzle', labelBn: 'পাজল' },
  { id: 'sports', labelEn: 'Football & Sports', labelBn: 'ফুটবল ও স্পোর্টস' },
  { id: 'arcade', labelEn: 'Arcade', labelBn: 'আর্কেড' },
  { id: 'multiplayer', labelEn: 'Multiplayer', labelBn: 'মাল্টিপ্লেয়ার' },
  { id: 'adventure', labelEn: 'Adventure', labelBn: 'অ্যাডভেঞ্চার' },
  { id: 'strategy', labelEn: 'Strategy', labelBn: 'স্ট্র্যাটেজি' },
  { id: 'kids', labelEn: 'Kids', labelBn: 'কিডস' },
];

export interface GameZoneGame {
  id: string;
  slug: string;
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  category: GameZoneCategoryKey;
  provider: GameZoneProviderKey;
  providerGameId: string;
  thumbnailUrl: string;
  embedUrl: string;
  attributionText: string;
  instructionsEn: string;
  instructionsBn: string;
  accessTier: 'free' | 'premium';
  featured: boolean;
  enabled: boolean;
  mobileSupported: boolean;
  requiresLandscape: boolean;
  aspectRatio: string;
  sortOrder: number;
  playCount: number;
  favoriteCount: number;
  favorited?: boolean;
  lastPlayedAt?: number;
  userPlayCount?: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface GameZonePackage {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  durationDays: number;
  priceBdt: number;
  badgeTextEn: string;
  badgeTextBn: string;
  featuresEn: string[];
  featuresBn: string[];
  enabled: boolean;
  sortOrder: number;
  updatedAt?: number;
}

export interface GameZonePassState {
  status: 'none' | 'trial_active' | 'trial_expired' | 'active' | 'expired';
  hasAccess: boolean;
  isTrial: boolean;
  trialUsed: boolean;
  trialEligible: boolean;
  trialEnabled: boolean;
  trialDurationHours: number;
  activePackageId: string;
  activePackageName: string;
  startedAt: number;
  expiresAt: number;
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
  lastPaymentId: string;
}

export interface GameZonePaymentMethod {
  id: string;
  code: 'bkash' | 'nagad' | 'rocket' | string;
  name: string;
  accountNumber: string;
  accountName: string;
  instructionsBn: string;
  instructionsEn: string;
}

export interface GameZonePaymentRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  packageId: string;
  packageName: string;
  durationDays: number;
  amountBdt: number;
  paymentMethod: string;
  receiverNumber: string;
  senderNumber: string;
  transactionId: string;
  screenshotUrl: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  reviewedBy: string;
  reviewedAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface GameZoneSettingsState {
  trialEnabled: boolean;
  trialDurationHours: number;
  autoGrantTrialOnRegister: boolean;
  gatewayMode: 'manual_admin_verify' | 'sslcommerz_ready' | 'bkash_tokenized_ready' | string;
}

export interface GameZoneProviderStatus {
  provider: GameZoneProviderKey;
  label: string;
  status: 'approved' | 'partner_key_required' | 'creator_opt_in';
  embeddable: boolean;
  notes: string;
}

export interface GameZoneExcludedProvider {
  provider: string;
  reason: string;
}

export interface GameZoneCatalogPayload {
  ok: boolean;
  games: GameZoneGame[];
  packages: GameZonePackage[];
  pass: GameZonePassState;
  settings: GameZoneSettingsState;
  favoriteIds: string[];
  recentGameIds: string[];
  paymentMethods: GameZonePaymentMethod[];
  gatewayConfig: {
    mode: string;
    supportsAutomatedCheckout: boolean;
    availableChannels: string[];
  };
  providerStatuses: GameZoneProviderStatus[];
  excludedProviders: GameZoneExcludedProvider[];
}

export interface GameZoneUserPassPayload {
  ok: boolean;
  pass: GameZonePassState;
  packages: GameZonePackage[];
  paymentMethods: GameZonePaymentMethod[];
  payments: GameZonePaymentRecord[];
  favoriteGames: GameZoneGame[];
  recentGames: GameZoneGame[];
  gatewayConfig: {
    mode: string;
    supportsAutomatedCheckout: boolean;
    availableChannels: string[];
  };
}

export interface GameZoneMemberSummary {
  userId: string;
  displayName: string;
  email: string;
  phone: string;
  status: string;
  activePackageId: string;
  activePackageName: string;
  trialUsed: boolean;
  startedAt: number;
  expiresAt: number;
  updatedAt: number;
}

export interface GameZoneAdminOverviewPayload {
  ok: boolean;
  games: GameZoneGame[];
  packages: GameZonePackage[];
  settings: GameZoneSettingsState;
  members: GameZoneMemberSummary[];
  payments: GameZonePaymentRecord[];
  mostPlayedGames: GameZoneGame[];
  kpis: {
    totalGames: number;
    enabledGames: number;
    freeGames: number;
    activePaidMembers: number;
    activeTrialMembers: number;
    expiredMembers: number;
    pendingPaymentsCount: number;
    totalRevenueBdt: number;
  };
  providerStatuses: GameZoneProviderStatus[];
  excludedProviders: GameZoneExcludedProvider[];
}
