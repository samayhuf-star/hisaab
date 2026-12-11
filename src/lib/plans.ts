export const PLAN_IDS = ['weekly', 'monthly', 'yearly', 'lifetime'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const LIFETIME_APP_TRIAL_DAYS = 7;

export type PlanDefinition = {
  id: PlanId;
  title: string;
  lengthLabel: string;
  cadence: 'week' | 'month' | 'year' | null;
  fallbackPrice: string;
  /** StoreKit introductory trial (yearly only). */
  trialDays: number | null;
  /** App-managed trial for lifetime (not a StoreKit intro). */
  appTrialDays: number | null;
  productIds: string[];
  storeKind: 'subs' | 'in-app';
};

/** Live App Store Connect product IDs (bundle com.samay.hisaab). */
export const PLANS: PlanDefinition[] = [
  {
    id: 'weekly',
    title: 'Weekly',
    lengthLabel: '1 week',
    cadence: 'week',
    fallbackPrice: '$2.99',
    trialDays: null,
    appTrialDays: null,
    productIds: ['hisaab_weekly'],
    storeKind: 'subs',
  },
  {
    id: 'monthly',
    title: 'Monthly',
    lengthLabel: '1 month',
    cadence: 'month',
    fallbackPrice: '$5.99',
    trialDays: null,
    appTrialDays: null,
    productIds: ['hisaab_monthly'],
    storeKind: 'subs',
  },
  {
    id: 'yearly',
    title: 'Yearly',
    lengthLabel: '1 year',
    cadence: 'year',
    fallbackPrice: '$29.99',
    trialDays: 7,
    appTrialDays: null,
    productIds: ['hisaab_yearly', 'hisaab_annual'],
    storeKind: 'subs',
  },
  {
    id: 'lifetime',
    title: 'Lifetime',
    lengthLabel: 'One-time',
    cadence: null,
    fallbackPrice: '$39.99',
    trialDays: null,
    appTrialDays: LIFETIME_APP_TRIAL_DAYS,
    productIds: ['hisaab_lifetime'],
    storeKind: 'in-app',
  },
];

export const SUBSCRIPTION_PRODUCT_IDS = PLANS.filter((p) => p.storeKind === 'subs').flatMap((p) => p.productIds);
export const ALL_PREMIUM_PRODUCT_IDS = PLANS.flatMap((p) => p.productIds);
export const LIFETIME_PRODUCT_IDS = PLANS.find((p) => p.id === 'lifetime')?.productIds ?? ['hisaab_lifetime'];

export type IntroPriceInfo = {
  price: number;
  periodUnit: string;
  periodNumberOfUnits: number;
};

export type IapStoreProduct = {
  productId: string;
  priceString: string;
  introPrice: IntroPriceInfo | null;
  raw: unknown;
};

export type PlanOffer<T = IapStoreProduct> = {
  plan: PlanDefinition;
  amount: string;
  priceLabel: string;
  live: boolean;
  trialDays: number | null;
  trialEligible: boolean;
  /** Lifetime: 7-day access granted in-app (expo-secure-store), not StoreKit. */
  usesAppTrial: boolean;
  storeProduct: T | null;
  resolvedProductId: string | null;
};

export type BillingPlatform = 'ios' | 'android' | 'other';

export function priceLabel(amount: string, plan: PlanDefinition): string {
  if (plan.cadence == null) return `${amount} one-time`;
  return `${amount}/${plan.cadence}`;
}

export function freeTrialDays(intro: IntroPriceInfo | null | undefined): number | null {
  if (!intro || intro.price > 0) return null;
  const units = intro.periodNumberOfUnits;
  if (!Number.isFinite(units) || units <= 0) return null;
  const unit = intro.periodUnit.toUpperCase();
  if (unit === 'DAY') return units;
  if (unit === 'WEEK') return units * 7;
  if (unit === 'MONTH') return units * 30;
  if (unit === 'YEAR') return units * 365;
  return null;
}

export function trialDaysFor(plan: PlanDefinition, intro: IntroPriceInfo | null | undefined): number | null {
  if (plan.trialDays == null) return null;
  if (!intro) return plan.trialDays;
  if (intro.price > 0) return null;
  return freeTrialDays(intro) ?? plan.trialDays;
}

export function matchStoreProduct(products: IapStoreProduct[], plan: PlanDefinition): IapStoreProduct | null {
  const ids = new Set(plan.productIds);
  return products.find((p) => ids.has(p.productId)) ?? null;
}

export function buildOffers(
  products: IapStoreProduct[],
  opts?: { introEligible?: boolean; lifetimeAppTrialAvailable?: boolean },
): PlanOffer[] {
  const introEligible = opts?.introEligible ?? true;
  const lifetimeAppTrialAvailable = opts?.lifetimeAppTrialAvailable ?? false;
  return PLANS.map((plan) => {
    const storeProduct = matchStoreProduct(products, plan);
    const liveAmount = storeProduct?.priceString?.trim() ?? '';
    const amount = liveAmount || plan.fallbackPrice;
    const trialFromStore = trialDaysFor(plan, storeProduct?.introPrice ?? null);
    const usesAppTrial = plan.id === 'lifetime' && lifetimeAppTrialAvailable;
    const trialEligible = plan.id === 'yearly' && introEligible;
    let trialDays: number | null = null;
    if (usesAppTrial && plan.appTrialDays != null) trialDays = plan.appTrialDays;
    else if (plan.id === 'yearly' && trialEligible) trialDays = trialFromStore ?? plan.trialDays;
    return {
      plan,
      amount,
      priceLabel: priceLabel(amount, plan),
      live: liveAmount.length > 0,
      trialDays,
      trialEligible: trialEligible || usesAppTrial,
      usesAppTrial,
      storeProduct,
      resolvedProductId: storeProduct?.productId ?? plan.productIds[0] ?? null,
    };
  });
}

export function planDetail(offer: Pick<PlanOffer, 'priceLabel' | 'trialDays' | 'plan' | 'usesAppTrial'>): string {
  if (offer.usesAppTrial && offer.trialDays != null) {
    return `${offer.trialDays} days free, then ${offer.priceLabel}. One-time purchase. Does not renew.`;
  }
  if (offer.plan.cadence == null) return 'One-time purchase. Does not renew.';
  if (offer.trialDays == null) return `Renews automatically at ${offer.priceLabel} until you cancel.`;
  return `${offer.trialDays}-day free trial, then ${offer.priceLabel}. Auto-renews until you cancel.`;
}

export function purchaseCta(offer: Pick<PlanOffer, 'plan' | 'trialDays' | 'usesAppTrial'>): string {
  if (offer.usesAppTrial && offer.trialDays != null) return `Start ${offer.trialDays}-day free trial`;
  if (offer.plan.id === 'lifetime') return 'Buy Lifetime';
  if (offer.trialDays == null) return `Subscribe ${offer.plan.title}`;
  return `Start ${offer.trialDays}-day free trial`;
}

export function purchaseCaption(offer: Pick<PlanOffer, 'plan' | 'priceLabel' | 'trialDays' | 'usesAppTrial'>): string {
  if (offer.usesAppTrial && offer.trialDays != null) {
    return `${offer.trialDays} days free, then ${offer.priceLabel}. Does not renew.`;
  }
  if (offer.plan.id === 'lifetime') return `${offer.priceLabel}. Does not renew.`;
  if (offer.trialDays == null) return `${offer.priceLabel}. Cancel anytime.`;
  return `Then ${offer.priceLabel}. Cancel anytime before the trial ends.`;
}

export function subscriptionDisclosure(platform: BillingPlatform): string {
  const account = platform === 'ios' ? 'your Apple ID' : platform === 'android' ? 'your Google Play account' : 'your store account';
  const manage = platform === 'ios'
    ? 'Settings > Apple ID > Subscriptions'
    : platform === 'android'
      ? 'Google Play > Payments and subscriptions'
      : 'your store account subscription settings';
  return `The yearly plan includes a 7-day free trial through Apple when you are eligible. Weekly and monthly plans renew at the shown price with no free trial. The lifetime plan offers a one-time 7-day free access period in the app before you pay; after that, you purchase lifetime access through Apple. Subscription payment is charged to ${account} at purchase or when a trial ends, and renews until canceled in ${manage} at least 24 hours before the period ends. Lifetime is charged once and does not renew.`;
}