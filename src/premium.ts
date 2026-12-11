import { Platform } from 'react-native';
import {
  ErrorCode,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  hasActiveSubscriptions,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  restorePurchases,
  deepLinkToSubscriptions,
  currentEntitlementIOS,
  isEligibleForIntroOfferIOS,
  type Product,
  type ProductSubscription,
  type Purchase,
  type PurchaseError,
} from 'expo-iap';
import {
  buildOffers,
  IapStoreProduct,
  LIFETIME_PRODUCT_IDS,
  PlanOffer,
  SUBSCRIPTION_PRODUCT_IDS,
  ALL_PREMIUM_PRODUCT_IDS,
} from './lib/plans';
import {
  canStartLifetimeAppTrial,
  isLifetimeAppTrialActiveNow,
  isLifetimeAppTrialExpired,
  startLifetimeAppTrial,
} from './lib/lifetimeTrial';
import { presentPaywall } from './paywallBridge';
import { logPurchaseFail, logPurchaseSuccess, logTrialStart } from './analytics';
import { markAutomaticPaywallShownThisSession, tryConsumeAutomaticPaywallSlot } from './lib/paywallSession';
import type { PaywallContext } from './analytics';

export const FREE_BILLS_PER_MONTH = 50;

const LIFETIME_IDS = LIFETIME_PRODUCT_IDS;
let connected = false;
let connectPromise: Promise<boolean> | null = null;

function subscriptionGroupId(): string | null {
  const id = process.env.EXPO_PUBLIC_IAP_SUBSCRIPTION_GROUP_ID?.trim();
  return id || null;
}

function introFromSubscription(product: ProductSubscription): IapStoreProduct['introPrice'] {
  const intro = product.subscriptionOffers?.find(
    (o) => o.type === 'introductory' && o.paymentMode === 'free-trial',
  );
  if (!intro?.period) return null;
  return {
    price: intro.price ?? 0,
    periodUnit: intro.period.unit ?? 'DAY',
    periodNumberOfUnits: intro.period.value ?? 0,
  };
}

function mapProduct(product: Product | ProductSubscription): IapStoreProduct {
  const isSub = product.type === 'subs';
  const intro = isSub ? introFromSubscription(product as ProductSubscription) : null;
  return {
    productId: product.id,
    priceString: product.displayPrice,
    introPrice: intro,
    raw: product,
  };
}

async function ensureConnected(): Promise<boolean> {
  if (connected) return true;
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  if (!connectPromise) {
    connectPromise = (async () => {
      try {
        const ok = await initConnection();
        connected = ok;
        return ok;
      } catch {
        connected = false;
        return false;
      }
    })();
  }
  return connectPromise;
}

let listenersAttached = false;

function attachPurchaseListeners() {
  if (listenersAttached) return;
  listenersAttached = true;
  purchaseUpdatedListener(async (purchase: Purchase) => {
    try {
      await finishTransaction({ purchase, isConsumable: false });
    } catch {
      /* finish on next restore */
    }
  });
  purchaseErrorListener(() => {});
}

export function initPurchases() {
  void (async () => {
    attachPurchaseListeners();
    await ensureConnected();
  })();
}

export const isConfigured = () => connected;

async function introOfferEligible(): Promise<boolean> {
  if (Platform.OS !== 'ios') return true;
  const groupId = subscriptionGroupId();
  if (!groupId) return true;
  try {
    return await isEligibleForIntroOfferIOS(groupId);
  } catch {
    return true;
  }
}

export async function hasStorePremium(): Promise<boolean> {
  if (!(await ensureConnected())) return false;
  try {
    if (Platform.OS === 'ios') {
      for (const sku of ALL_PREMIUM_PRODUCT_IDS) {
        const ent = await currentEntitlementIOS(sku);
        if (ent) return true;
      }
    }
    if (await hasActiveSubscriptions(SUBSCRIPTION_PRODUCT_IDS)) return true;
    const purchases = await getAvailablePurchases();
    return purchases.some((p) => LIFETIME_IDS.includes(p.productId));
  } catch {
    return false;
  }
}

export async function hasPremium(): Promise<boolean> {
  if (await isLifetimeAppTrialActiveNow()) return true;
  return hasStorePremium();
}

export async function shouldPreselectLifetimeOnPaywall(): Promise<boolean> {
  if (await hasStorePremium()) return false;
  return isLifetimeAppTrialExpired();
}

export async function loadPlanOffers(): Promise<PlanOffer[]> {
  const lifetimeAppTrialAvailable = await canStartLifetimeAppTrial();
  if (!(await ensureConnected())) {
    return buildOffers([], { lifetimeAppTrialAvailable });
  }
  const subSkus = PLANS_SUB_SKUS();
  const inAppSkus = PLANS_INAPP_SKUS();
  const introEligible = await introOfferEligible();
  const products: IapStoreProduct[] = [];
  try {
    if (subSkus.length) {
      const subs = (await fetchProducts({ skus: subSkus, type: 'subs' })) ?? [];
      products.push(...subs.map((p) => mapProduct(p as ProductSubscription)));
    }
    if (inAppSkus.length) {
      const items = (await fetchProducts({ skus: inAppSkus, type: 'in-app' })) ?? [];
      products.push(...items.map((p) => mapProduct(p)));
    }
  } catch {
    return buildOffers([], { introEligible, lifetimeAppTrialAvailable });
  }
  return buildOffers(products, { introEligible, lifetimeAppTrialAvailable });
}

function PLANS_SUB_SKUS(): string[] {
  return [...new Set(SUBSCRIPTION_PRODUCT_IDS)];
}

function PLANS_INAPP_SKUS(): string[] {
  return [...new Set(LIFETIME_IDS)];
}

export function purchaseWasCancelled(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as PurchaseError & { userCancelled?: boolean };
  return e.code === ErrorCode.UserCancelled || e.userCancelled === true;
}

export function purchaseErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  return 'Something went wrong. Please try again.';
}

export async function purchasePlan(offer: PlanOffer): Promise<boolean> {
  const productId = offer.resolvedProductId ?? offer.plan.productIds[0];
  if (!productId) throw new Error('No product id for plan');

  if (offer.usesAppTrial) {
    await startLifetimeAppTrial();
    await logTrialStart(productId);
    return await isLifetimeAppTrialActiveNow();
  }

  if (!(await ensureConnected())) throw new Error('Store not available');

  if (offer.trialDays != null && offer.trialEligible && offer.plan.id === 'yearly') {
    await logTrialStart(productId);
  }

  const isSub = offer.plan.storeKind === 'subs';
  await requestPurchase({
    request: {
      apple: { sku: productId },
      google: { skus: [productId] },
    },
    type: isSub ? 'subs' : 'in-app',
  });
  const premium = await hasPremium();
  if (premium) await logPurchaseSuccess(productId);
  else await logPurchaseFail(productId, 'entitlement_inactive');
  return premium;
}

export async function ensureCanBill(billsThisMonth: number): Promise<boolean> {
  if (billsThisMonth < FREE_BILLS_PER_MONTH) return true;
  if (await hasPremium()) return true;
  if (!tryConsumeAutomaticPaywallSlot()) return false;
  const ctx: PaywallContext = { placement: 'usage' };
  if (await shouldPreselectLifetimeOnPaywall()) ctx.initialPlanId = 'lifetime';
  await presentPaywall(ctx);
  return hasPremium();
}

export async function openPaywall() {
  await presentPaywall({ placement: 'settings' });
}

export async function openCustomerCenter() {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  if (!(await ensureConnected())) return;
  try {
    await deepLinkToSubscriptions({});
  } catch {
    /* user can open Settings manually */
  }
}

export async function restore(): Promise<boolean | null> {
  if (!(await ensureConnected())) return null;
  try {
    await restorePurchases();
    const purchases = await getAvailablePurchases();
    for (const purchase of purchases) {
      try {
        await finishTransaction({ purchase, isConsumable: false });
      } catch {
        /* continue */
      }
    }
    return await hasPremium();
  } catch {
    return null;
  }
}

/** After first paywall following onboarding. */
export async function showPostOnboardingPaywall(): Promise<void> {
  if (await hasPremium()) return;
  markAutomaticPaywallShownThisSession();
  const ctx: PaywallContext = { placement: 'post_onboarding' };
  if (await shouldPreselectLifetimeOnPaywall()) ctx.initialPlanId = 'lifetime';
  await presentPaywall(ctx);
}