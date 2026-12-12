import type { ProductSubscription } from 'expo-iap';
import {
  PRODUCT_MONTHLY,
  PRODUCT_MONTHLY_BUNDLE,
  PRODUCT_YEARLY,
  PRODUCT_YEARLY_BUNDLE,
} from './subscriptionSkus';

export const PLAN_IDS = ['monthly', 'yearly'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export type PlanDefinition = {
  id: PlanId;
  title: string;
  lengthLabel: string;
  cadence: 'month' | 'year';
  fallbackPrice: string;
  trialDays: number;
  productIds: string[];
};

export const PLANS: PlanDefinition[] = [
  {
    id: 'yearly',
    title: 'Yearly',
    lengthLabel: '1 year',
    cadence: 'year',
    fallbackPrice: '$29.99',
    trialDays: 7,
    productIds: [PRODUCT_YEARLY, PRODUCT_YEARLY_BUNDLE, 'hisaab_annual'],
  },
  {
    id: 'monthly',
    title: 'Monthly',
    lengthLabel: '1 month',
    cadence: 'month',
    fallbackPrice: '$4.99',
    trialDays: 7,
    productIds: [PRODUCT_MONTHLY, PRODUCT_MONTHLY_BUNDLE],
  },
];

export type PlanOffer = {
  plan: PlanDefinition;
  amount: string;
  priceLabel: string;
  live: boolean;
  trialDays: number | null;
  storeProduct: ProductSubscription | null;
};

export type BillingPlatform = 'ios' | 'android' | 'other';

export function priceLabel(amount: string, plan: PlanDefinition): string {
  return `${amount}/${plan.cadence}`;
}

function freeTrialDaysFromProduct(product: ProductSubscription | null): number | null {
  if (!product?.subscriptionOffers?.length) return null;
  for (const offer of product.subscriptionOffers) {
    if (offer.paymentMode === 'free-trial' && offer.period) {
      const { unit, value } = offer.period;
      const n = value ?? 1;
      if (unit === 'day') return n;
      if (unit === 'week') return n * 7;
      if (unit === 'month') return n * 30;
    }
  }
  return null;
}

export function trialDaysFor(plan: PlanDefinition, product: ProductSubscription | null): number | null {
  const fromStore = freeTrialDaysFromProduct(product);
  if (fromStore != null) return fromStore;
  return plan.trialDays;
}

export function matchProduct(products: ProductSubscription[], plan: PlanDefinition): ProductSubscription | null {
  const ids = new Set(plan.productIds);
  return products.find((p) => ids.has(p.id)) ?? null;
}

export function buildOffers(products: ProductSubscription[]): PlanOffer[] {
  return PLANS.map((plan) => {
    const storeProduct = matchProduct(products, plan);
    const liveAmount = storeProduct?.displayPrice?.trim() ?? '';
    const amount = liveAmount || plan.fallbackPrice;
    return {
      plan,
      amount,
      priceLabel: priceLabel(amount, plan),
      live: liveAmount.length > 0,
      trialDays: trialDaysFor(plan, storeProduct),
      storeProduct,
    };
  });
}

export function planDetail(offer: Pick<PlanOffer, 'priceLabel' | 'trialDays' | 'plan'>): string {
  if (offer.trialDays == null) return `Renews automatically at ${offer.priceLabel} until you cancel.`;
  return `${offer.trialDays}-day free trial, then ${offer.priceLabel}. Auto-renews until you cancel.`;
}

export function purchaseCta(offer: Pick<PlanOffer, 'plan' | 'trialDays'>): string {
  if (offer.trialDays == null) return `Subscribe ${offer.plan.title}`;
  return `Start ${offer.trialDays}-day free trial`;
}

export function purchaseCaption(offer: Pick<PlanOffer, 'plan' | 'priceLabel' | 'trialDays'>): string {
  if (offer.trialDays == null) return `${offer.priceLabel}. Cancel anytime.`;
  return `Then ${offer.priceLabel}. Cancel anytime before the trial ends.`;
}

export function subscriptionDisclosure(platform: BillingPlatform): string {
  const account = platform === 'ios' ? 'your Apple ID' : platform === 'android' ? 'your Google Play account' : 'your store account';
  const manage =
    platform === 'ios'
      ? 'Settings > Apple ID > Subscriptions'
      : platform === 'android'
        ? 'Google Play > Payments and subscriptions'
        : 'your store account subscription settings';
  return `Monthly and yearly Bahi Khaata Premium plans include a 7-day free trial. After the trial, the plan you select renews automatically at the price shown until you cancel. Payment is charged to ${account} when the trial ends, and again at the start of each renewal. Cancel anytime in ${manage} at least 24 hours before the trial or the current period ends, or the plan renews and you are charged. Any unused part of a free trial is forfeited if you purchase another subscription.`;
}