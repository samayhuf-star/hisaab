export const PLAN_IDS = ['weekly', 'monthly', 'yearly', 'lifetime'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export type PlanDefinition = {
  id: PlanId;
  title: string;
  lengthLabel: string;
  cadence: 'week' | 'month' | 'year' | null;
  fallbackPrice: string;
  trialDays: number | null;
  packageType: string;
  packageIds: string[];
  productIds: string[];
};

/** Store list prices used when RevenueCat has not returned a localized price yet. */
export const PLANS: PlanDefinition[] = [
  {
    id: 'weekly',
    title: 'Weekly',
    lengthLabel: '1 week',
    cadence: 'week',
    fallbackPrice: '$2.99',
    trialDays: 7,
    packageType: 'WEEKLY',
    packageIds: ['$rc_weekly', 'weekly'],
    productIds: ['hisaab_weekly'],
  },
  {
    id: 'monthly',
    title: 'Monthly',
    lengthLabel: '1 month',
    cadence: 'month',
    fallbackPrice: '$5.99',
    trialDays: 7,
    packageType: 'MONTHLY',
    packageIds: ['$rc_monthly', 'monthly'],
    productIds: ['hisaab_monthly'],
  },
  {
    id: 'yearly',
    title: 'Yearly',
    lengthLabel: '1 year',
    cadence: 'year',
    fallbackPrice: '$29.99',
    trialDays: 7,
    packageType: 'ANNUAL',
    packageIds: ['$rc_annual', 'yearly', 'annual'],
    productIds: ['hisaab_yearly', 'hisaab_annual'],
  },
  {
    id: 'lifetime',
    title: 'Lifetime',
    lengthLabel: 'One-time',
    cadence: null,
    fallbackPrice: '$39.99',
    trialDays: null,
    packageType: 'LIFETIME',
    packageIds: ['$rc_lifetime', 'lifetime'],
    productIds: ['hisaab_lifetime'],
  },
];

export type IntroPriceInfo = {
  price: number;
  periodUnit: string;
  periodNumberOfUnits: number;
};

export type StorePackageLike = {
  identifier: string;
  packageType: string;
  product: {
    identifier: string;
    priceString: string;
    introPrice: IntroPriceInfo | null;
  };
};

export type PlanOffer<T extends StorePackageLike = StorePackageLike> = {
  plan: PlanDefinition;
  amount: string;
  priceLabel: string;
  live: boolean;
  trialDays: number | null;
  storePackage: T | null;
};

export type BillingPlatform = 'ios' | 'android' | 'other';

export function priceLabel(amount: string, plan: PlanDefinition): string {
  if (plan.cadence == null) return `${amount} one-time`;
  return `${amount}/${plan.cadence}`;
}

/** Day count of a free introductory offer. Paid intros are not a free trial. */
export function freeTrialDays(intro: IntroPriceInfo | null | undefined): number | null {
  if (!intro || intro.price > 0) return null;
  const units = intro.periodNumberOfUnits;
  if (!Number.isFinite(units) || units <= 0) return null;
  const unit = intro.periodUnit.toUpperCase();
  if (unit === 'DAY') return units;
  if (unit === 'WEEK') return units * 7;
  return null;
}

export function trialDaysFor(plan: PlanDefinition, intro: IntroPriceInfo | null | undefined): number | null {
  if (plan.trialDays == null) return null;
  if (!intro) return plan.trialDays;
  if (intro.price > 0) return null;
  return freeTrialDays(intro) ?? plan.trialDays;
}

export function matchPackage<T extends StorePackageLike>(packages: T[], plan: PlanDefinition): T | null {
  const byType = packages.find((pkg) => pkg.packageType === plan.packageType);
  if (byType) return byType;
  const packageIds = new Set(plan.packageIds);
  const byPackage = packages.find((pkg) => packageIds.has(pkg.identifier));
  if (byPackage) return byPackage;
  const productIds = new Set(plan.productIds);
  return packages.find((pkg) => productIds.has(pkg.product.identifier)) ?? null;
}

export function collectPackages<T extends StorePackageLike>(offerings: {
  current: { availablePackages: readonly T[] } | null;
  all: { [key: string]: { availablePackages: readonly T[] } };
}): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  const push = (pkg: T) => {
    const key = `${pkg.identifier}::${pkg.product.identifier}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(pkg);
  };
  for (const pkg of offerings.current?.availablePackages ?? []) push(pkg);
  for (const offering of Object.values(offerings.all)) {
    for (const pkg of offering.availablePackages) push(pkg);
  }
  return out;
}

export function buildOffers<T extends StorePackageLike>(packages: T[]): PlanOffer<T>[] {
  return PLANS.map((plan) => {
    const storePackage = matchPackage(packages, plan);
    const liveAmount = storePackage?.product.priceString?.trim() ?? '';
    const amount = liveAmount || plan.fallbackPrice;
    return {
      plan,
      amount,
      priceLabel: priceLabel(amount, plan),
      live: liveAmount.length > 0,
      trialDays: trialDaysFor(plan, storePackage?.product.introPrice),
      storePackage,
    };
  });
}

export function planDetail(offer: Pick<PlanOffer, 'priceLabel' | 'trialDays' | 'plan'>): string {
  if (offer.plan.cadence == null) return 'One-time purchase. Does not renew.';
  if (offer.trialDays == null) return `Renews automatically at ${offer.priceLabel} until you cancel.`;
  return `${offer.trialDays}-day free trial, then ${offer.priceLabel}. Auto-renews until you cancel.`;
}

export function purchaseCta(offer: Pick<PlanOffer, 'plan' | 'trialDays'>): string {
  if (offer.plan.id === 'lifetime') return 'Buy Lifetime';
  if (offer.trialDays == null) return `Subscribe ${offer.plan.title}`;
  return `Start ${offer.trialDays}-day free trial`;
}

export function purchaseCaption(offer: Pick<PlanOffer, 'plan' | 'priceLabel' | 'trialDays'>): string {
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
  return `Weekly, monthly, and yearly Bahi Khaata Premium plans include a 7-day free trial. After the trial, the plan you select renews automatically at the price shown for that plan (per week, month, or year) until you cancel. Payment is charged to ${account} when the trial ends, and again at the start of each renewal. Cancel anytime in ${manage} at least 24 hours before the trial or the current period ends, or the plan renews and you are charged. Any unused part of a free trial is forfeited if you purchase a subscription. Lifetime is a one-time purchase at the price shown. It has no free trial and it does not renew.`;
}
