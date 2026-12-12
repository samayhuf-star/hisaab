import Constants from 'expo-constants';

const bundle =
  Constants.expoConfig?.ios?.bundleIdentifier ||
  Constants.expoConfig?.android?.package ||
  'com.samay.hisaab';

/** Primary SKUs configured in App Store Connect / Play Console. */
export const PRODUCT_MONTHLY = 'hisaab_monthly';
export const PRODUCT_YEARLY = 'hisaab_yearly';

/** Fallback SKUs when store products use bundle-scoped ids. */
export const PRODUCT_MONTHLY_BUNDLE = `${bundle}.pro.monthly`;
export const PRODUCT_YEARLY_BUNDLE = `${bundle}.pro.annual`;

export const SUBSCRIPTION_SKUS = [PRODUCT_MONTHLY, PRODUCT_YEARLY, PRODUCT_MONTHLY_BUNDLE, PRODUCT_YEARLY_BUNDLE] as const;

/** Legacy RevenueCat / older plans that should still grant Premium. */
export const LEGACY_PREMIUM_SKUS = [
  'hisaab_weekly',
  'hisaab_annual',
  'hisaab_lifetime',
  `${bundle}.pro.weekly`,
] as const;

export const ALL_PREMIUM_SKUS = [...SUBSCRIPTION_SKUS, ...LEGACY_PREMIUM_SKUS] as const;

export function isPremiumSku(sku: string | null | undefined): boolean {
  if (!sku) return false;
  return (ALL_PREMIUM_SKUS as readonly string[]).includes(sku);
}