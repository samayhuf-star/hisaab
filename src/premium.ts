import { Platform } from 'react-native';
import Purchases, { CustomerInfo, PURCHASES_ERROR_CODE, PurchasesPackage } from 'react-native-purchases';
import RevenueCatUI from 'react-native-purchases-ui';
import { buildOffers, collectPackages, PlanOffer } from './lib/plans';
import { presentPaywall } from './paywallBridge';
import { ANDROID_FREE_WITH_ADS, setAdsHidden, shouldHideAds } from './ads';

export const ENTITLEMENT = 'premium';
export const FREE_BILLS_PER_MONTH = 50;
let configured = false;

const RC_ANDROID_FALLBACK = 'goog_jMwendbOnPKDwofqYfvmuuZiJfo';
const RC_AMAZON_KEY = process.env.EXPO_PUBLIC_RC_AMAZON_KEY || 'amzn_YsOMmcUkETpoipSoIIRIBKkMqQE';

export function initPurchases() {
  const store = (process.env.EXPO_PUBLIC_STORE || '').trim().toLowerCase();
  const useAmazon = Platform.OS === 'android' && (store === 'amazon' || process.env.EXPO_PUBLIC_USE_AMAZON === 'true');
  if (Platform.OS === 'android' && (store === 'samsung' || store === 'huawei')) return;
  const key = Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_RC_IOS_KEY
    : (useAmazon ? RC_AMAZON_KEY : (process.env.EXPO_PUBLIC_RC_ANDROID_KEY || RC_ANDROID_FALLBACK));
  if (!key || configured) return;
  try {
    if (__DEV__) Purchases.setLogLevel(Purchases.LOG_LEVEL.DEBUG);
    Purchases.configure(useAmazon ? { apiKey: key, useAmazon: true } : { apiKey: key });
    if (Platform.OS === 'ios') Purchases.enableAdServicesAttributionTokenCollection();
    configured = true;
    // Pro stops every ad at once (Android shows ads by default; the listener also fires after purchase and restore).
    Purchases.addCustomerInfoUpdateListener((c) => setAdsHidden(shouldHideAds(isPremium(c))));
    Purchases.getCustomerInfo().then((c) => setAdsHidden(shouldHideAds(isPremium(c)))).catch(() => {});
  } catch { /* app still works on free tier */ }
}

export const isConfigured = () => configured;
export const isPremium = (c: CustomerInfo) => !!c.entitlements.active[ENTITLEMENT];

export async function hasPremium(): Promise<boolean> {
  if (!configured) return false;
  try { return isPremium(await Purchases.getCustomerInfo()); } catch { return false; }
}

export async function loadPlanOffers(): Promise<PlanOffer<PurchasesPackage>[]> {
  if (!configured) return buildOffers<PurchasesPackage>([]);
  try {
    const offerings = await Purchases.getOfferings();
    return buildOffers(collectPackages(offerings));
  } catch {
    return buildOffers<PurchasesPackage>([]);
  }
}

export function purchaseWasCancelled(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { userCancelled?: boolean | null; code?: string };
  return e.userCancelled === true || e.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
}

export function purchaseErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  return 'Something went wrong. Please try again.';
}

export async function purchasePlan(pkg: PurchasesPackage): Promise<boolean> {
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return isPremium(customerInfo);
}

/** Shows the paywall when the free limit is hit. Returns true if the user may continue. */
export async function ensureCanBill(billsThisMonth: number): Promise<boolean> {
  if (ANDROID_FREE_WITH_ADS) return true; // Android: every feature is free with ads; Premium only removes the ads
  if (billsThisMonth < FREE_BILLS_PER_MONTH) return true;
  if (!configured) return true; // no key in this build: never block the user
  if (await hasPremium()) return true;
  if (await presentPaywall()) return true;
  return hasPremium();
}

export async function openPaywall() {
  await presentPaywall();
}
export async function openCustomerCenter() {
  if (!configured) return;
  try { await RevenueCatUI.presentCustomerCenter(); } catch { /* ignore */ }
}
export async function restore(): Promise<boolean | null> {
  if (!configured) return null;
  try { return isPremium(await Purchases.restorePurchases()); } catch { return null; }
}
