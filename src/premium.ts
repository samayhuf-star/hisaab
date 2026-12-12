import Constants from 'expo-constants';
import { Platform } from 'react-native';
import {
  deepLinkToSubscriptions,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  hasActiveSubscriptions,
  initConnection,
  isUserCancelledError,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  type ProductSubscription,
  type Purchase,
} from 'expo-iap';
import { buildOffers, PlanOffer } from './lib/plans';
import { ALL_PREMIUM_SKUS, isPremiumSku, PRODUCT_YEARLY, SUBSCRIPTION_SKUS } from './lib/subscriptionSkus';
import { getSetting, setSetting } from './db';
import { presentPaywall } from './paywallBridge';
import { logAnalyticsEvent } from './analytics';

export const FREE_BILLS_PER_MONTH = 50;
const REWARDED_UNTIL_KEY = 'rewarded_unlimited_until';

let configured = false;
let cachedProducts: ProductSubscription[] = [];
let premiumListeners: Array<() => void> = [];
type PurchaseWaiter = { resolve: (p: Purchase) => void; reject: (e: unknown) => void };
let purchaseWaiters: PurchaseWaiter[] = [];

function notifyPremiumListeners() {
  premiumListeners.forEach((fn) => fn());
}

export function subscribePremium(listener: () => void): () => void {
  premiumListeners.push(listener);
  return () => {
    premiumListeners = premiumListeners.filter((fn) => fn !== listener);
  };
}

function settlePurchaseWaiters(purchase: Purchase) {
  const waiters = purchaseWaiters.splice(0);
  waiters.forEach((w) => w.resolve(purchase));
}

function rejectPurchaseWaiters(error: unknown) {
  const waiters = purchaseWaiters.splice(0);
  waiters.forEach((w) => w.reject(error));
}

export function initPurchases() {
  if (configured || Platform.OS === 'web') return;
  void (async () => {
    try {
      const ok = await initConnection();
      if (!ok) return;
      configured = true;
      purchaseUpdatedListener(async (purchase) => {
        if (isPremiumSku(purchase.productId)) {
          try {
            await finishTransaction({ purchase, isConsumable: false });
          } catch {
            /* ignore */
          }
          void logAnalyticsEvent('purchase_completed', { product_id: purchase.productId });
          notifyPremiumListeners();
        }
        settlePurchaseWaiters(purchase);
      });
      purchaseErrorListener((error) => {
        if (!isUserCancelledError(error)) console.warn('purchase error', error.message);
        rejectPurchaseWaiters(error);
      });
      await refreshStoreProducts();
      await recoverUnfinishedPurchases();
    } catch {
      configured = false;
    }
  })();
}

export const isConfigured = () => configured;

async function recoverUnfinishedPurchases() {
  if (!configured) return;
  try {
    const purchases = await getAvailablePurchases();
    for (const purchase of purchases) {
      if (isPremiumSku(purchase.productId)) {
        await finishTransaction({ purchase, isConsumable: false });
      }
    }
  } catch {
    /* ignore */
  }
}

export async function refreshStoreProducts(): Promise<void> {
  if (!configured) return;
  try {
    const products = await fetchProducts({ skus: [...SUBSCRIPTION_SKUS], type: 'subs' });
    cachedProducts = (products ?? []).filter((p): p is ProductSubscription => p.type === 'subs');
  } catch {
    cachedProducts = [];
  }
}

export async function rewardUnlimitedUntil(iso: string) {
  await setSetting(REWARDED_UNTIL_KEY, iso);
  notifyPremiumListeners();
}

async function rewardedActive(): Promise<boolean> {
  const until = await getSetting(REWARDED_UNTIL_KEY);
  if (!until) return false;
  const t = Date.parse(until);
  if (!Number.isFinite(t) || t <= Date.now()) {
    await setSetting(REWARDED_UNTIL_KEY, '');
    return false;
  }
  return true;
}

export async function hasPremium(): Promise<boolean> {
  if (await rewardedActive()) return true;
  if (!configured) return false;
  try {
    if (await hasActiveSubscriptions([...ALL_PREMIUM_SKUS])) return true;
    const purchases = await getAvailablePurchases();
    return purchases.some((p) => isPremiumSku(p.productId));
  } catch {
    return false;
  }
}

export async function loadPlanOffers(): Promise<PlanOffer[]> {
  if (!configured) return buildOffers([]);
  if (cachedProducts.length === 0) await refreshStoreProducts();
  return buildOffers(cachedProducts);
}

export function purchaseWasCancelled(error: unknown): boolean {
  return isUserCancelledError(error);
}

export function purchaseErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  return 'Something went wrong. Please try again.';
}

function firstOfferToken(product: ProductSubscription): string | null {
  const offers = product.subscriptionOffers ?? [];
  const trial = offers.find((o) => o.paymentMode === 'free-trial' && o.offerTokenAndroid);
  if (trial?.offerTokenAndroid) return trial.offerTokenAndroid;
  const any = offers.find((o) => o.offerTokenAndroid);
  return any?.offerTokenAndroid ?? null;
}

function waitForPurchase(): Promise<Purchase> {
  return new Promise((resolve, reject) => {
    purchaseWaiters.push({ resolve, reject });
  });
}

export async function purchasePlan(offer: PlanOffer): Promise<boolean> {
  if (!configured || !offer.storeProduct) return false;
  const product = offer.storeProduct;
  await logAnalyticsEvent('purchase_started', { plan: offer.plan.id, product_id: product.id });
  const purchasePromise = waitForPurchase();
  const googleOffers = firstOfferToken(product);
  try {
    await requestPurchase({
      type: 'subs',
      request: {
        apple: { sku: product.id },
        google: googleOffers
          ? { skus: [product.id], subscriptionOffers: [{ sku: product.id, offerToken: googleOffers }] }
          : { skus: [product.id] },
      },
    });
  } catch (error) {
    rejectPurchaseWaiters(error);
    throw error;
  }
  const purchase = await purchasePromise;
  if (!isPremiumSku(purchase.productId)) return false;
  notifyPremiumListeners();
  return true;
}

export async function ensureCanBill(billsThisMonth: number): Promise<boolean> {
  if (billsThisMonth < FREE_BILLS_PER_MONTH) return true;
  if (!configured) return true;
  if (await hasPremium()) return true;
  if (await presentPaywall('bill_limit')) return true;
  return hasPremium();
}

export async function openPaywall(source?: string) {
  await presentPaywall(source);
}

export async function openCustomerCenter() {
  if (Platform.OS === 'web') return;
  const pkg =
    Constants.expoConfig?.android?.package ||
    Constants.expoConfig?.ios?.bundleIdentifier ||
    'com.samay.hisaab';
  try {
    await deepLinkToSubscriptions({
      skuAndroid: PRODUCT_YEARLY,
      packageNameAndroid: pkg,
    });
  } catch {
    /* ignore */
  }
}

export async function restore(): Promise<boolean | null> {
  if (!configured) return null;
  try {
    await getAvailablePurchases();
    const active = await hasPremium();
    if (active) notifyPremiumListeners();
    return active;
  } catch {
    return null;
  }
}