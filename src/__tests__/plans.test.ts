import type { ProductSubscription } from 'expo-iap';
import {
  buildOffers,
  PLANS,
  planDetail,
  purchaseCaption,
  purchaseCta,
  subscriptionDisclosure,
} from '../lib/plans';

function product(input: { id: string; displayPrice: string; trial?: boolean }): ProductSubscription {
  return {
    id: input.id,
    currency: 'USD',
    description: '',
    displayPrice: input.displayPrice,
    platform: 'ios',
    title: input.id,
    type: 'subs',
    subscriptionOffers: input.trial
      ? [{ id: 'trial', displayPrice: '$0.00', price: 0, type: 'introductory', paymentMode: 'free-trial', period: { unit: 'day', value: 7 } }]
      : [],
  } as unknown as ProductSubscription;
}

describe('plan offers', () => {
  it('shows monthly and yearly fallback prices with a 7-day trial', () => {
    const offers = buildOffers([]);
    expect(offers.map((offer) => offer.plan.id)).toEqual(['yearly', 'monthly']);
    expect(offers.map((offer) => offer.priceLabel)).toEqual(['$29.99/year', '$4.99/month']);
    expect(offers.map((offer) => offer.trialDays)).toEqual([7, 7]);
    for (const offer of offers) {
      expect(planDetail(offer)).toBe(`7-day free trial, then ${offer.priceLabel}. Auto-renews until you cancel.`);
      expect(purchaseCta(offer)).toBe('Start 7-day free trial');
      expect(purchaseCaption(offer)).toBe(`Then ${offer.priceLabel}. Cancel anytime before the trial ends.`);
    }
  });

  it('uses store prices when products are returned', () => {
    const offers = buildOffers([
      product({ id: 'hisaab_yearly', displayPrice: '₹2499' }),
      product({ id: 'hisaab_monthly', displayPrice: '₹449', trial: true }),
    ]);
    expect(offers.find((o) => o.plan.id === 'yearly')?.priceLabel).toBe('₹2499/year');
    expect(offers.find((o) => o.plan.id === 'monthly')?.live).toBe(true);
  });

  it('maps legacy and bundle product ids', () => {
    const offers = buildOffers([product({ id: 'hisaab_annual', displayPrice: '$29.99' })]);
    expect(offers.find((o) => o.plan.id === 'yearly')?.amount).toBe('$29.99');
    expect(PLANS.find((p) => p.id === 'monthly')?.productIds).toContain('hisaab_monthly');
  });
});

describe('subscription disclosure', () => {
  it('states the trial, auto-renewal, and cancellation window', () => {
    const text = subscriptionDisclosure('ios');
    expect(text).toContain('7-day free trial');
    expect(text).toContain('renews automatically');
    expect(text).toContain('at least 24 hours');
    expect(text).toContain('your Apple ID');
    expect(text).not.toContain('Lifetime');
  });

  it('uses the Google Play account on Android', () => {
    const text = subscriptionDisclosure('android');
    expect(text).toContain('your Google Play account');
    expect(text).not.toContain('Apple ID');
  });
});