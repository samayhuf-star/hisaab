import {
  buildOffers,
  freeTrialDays,
  PLANS,
  planDetail,
  purchaseCaption,
  purchaseCta,
  IapStoreProduct,
  subscriptionDisclosure,
} from '../lib/plans';

function product(input: {
  productId: string;
  priceString: string;
  introPrice?: IapStoreProduct['introPrice'];
}): IapStoreProduct {
  return {
    productId: input.productId,
    priceString: input.priceString,
    introPrice: input.introPrice ?? null,
    raw: {},
  };
}

describe('plan offers', () => {
  it('returns empty live offers when the store returned no products', () => {
    const offers = buildOffers([]);
    expect(offers.map((offer) => offer.plan.id)).toEqual(['weekly', 'monthly', 'yearly', 'lifetime']);
    expect(offers.every((offer) => !offer.live)).toBe(true);
    expect(offers.every((offer) => offer.priceLabel === '')).toBe(true);
  });

  it('uses localized store prices and a 7-day trial when eligible', () => {
    const weekly = product({
      productId: 'hisaab_weekly',
      priceString: '₹249',
      introPrice: { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 },
    });
    const offer = buildOffers([weekly], { introEligible: true }).find((item) => item.plan.id === 'weekly');
    expect(offer?.live).toBe(true);
    expect(offer?.priceLabel).toBe('₹249/week');
    expect(offer?.trialDays).toBe(7);
    expect(freeTrialDays({ price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 })).toBe(7);
    expect(planDetail(offer!)).toContain('7-day free trial');
    expect(purchaseCta(offer!)).toBe('Start 7-day free trial');
    expect(purchaseCaption(offer!)).toContain('Then ₹249/week');
  });

  it('does not call a paid intro a free trial', () => {
    const monthly = product({
      productId: 'hisaab_monthly',
      priceString: '$5.99',
      introPrice: { price: 0.99, periodUnit: 'DAY', periodNumberOfUnits: 7 },
    });
    const offer = buildOffers([monthly], { introEligible: true }).find((item) => item.plan.id === 'monthly');
    expect(offer?.trialDays).toBeNull();
    expect(planDetail(offer!)).toBe('Renews automatically at $5.99/month until you cancel.');
    expect(purchaseCta(offer!)).toBe('Subscribe Monthly');
  });

  it('maps products by product id across all plans', () => {
    const offers = buildOffers(
      [
        product({ productId: 'hisaab_weekly', priceString: '$3.00' }),
        product({ productId: 'hisaab_monthly', priceString: '$6.00' }),
        product({ productId: 'hisaab_yearly', priceString: '$30.00' }),
        product({ productId: 'hisaab_lifetime', priceString: '$40.00' }),
      ],
      { introEligible: false },
    );
    expect(offers.find((offer) => offer.plan.id === 'weekly')?.amount).toBe('$3.00');
    expect(offers.find((offer) => offer.plan.id === 'monthly')?.amount).toBe('$6.00');
    expect(offers.find((offer) => offer.plan.id === 'yearly')?.amount).toBe('$30.00');
    expect(offers.find((offer) => offer.plan.id === 'lifetime')?.amount).toBe('$40.00');
    const life = offers.find((offer) => offer.plan.id === 'lifetime');
    expect(planDetail(life!)).toBe('One-time purchase. Does not renew.');
    expect(purchaseCta(life!)).toBe('Buy Lifetime');
    expect(purchaseCaption(life!)).toBe('$40.00 one-time. Does not renew.');
  });

  it('keeps product ids aligned with the four plans', () => {
    expect(PLANS.find((plan) => plan.id === 'weekly')?.productIds).toContain('hisaab_weekly');
    expect(PLANS.find((plan) => plan.id === 'monthly')?.productIds).toContain('hisaab_monthly');
    expect(PLANS.find((plan) => plan.id === 'yearly')?.productIds).toEqual(expect.arrayContaining(['hisaab_yearly', 'hisaab_annual']));
    expect(PLANS.find((plan) => plan.id === 'lifetime')?.productIds).toContain('hisaab_lifetime');
  });
});

describe('subscription disclosure', () => {
  it('states the trial, auto-renewal, cancellation window, and lifetime terms', () => {
    const text = subscriptionDisclosure('ios');
    expect(text).toContain('7-day free trial');
    expect(text).toContain('renews automatically');
    expect(text).toContain('at least 24 hours');
    expect(text).toContain('your Apple ID');
    expect(text).toContain('Settings > Apple ID > Subscriptions');
    expect(text).toContain('Lifetime is a one-time purchase');
    expect(text).toContain('does not renew');
    expect(text.toLowerCase()).not.toContain('medical');
    expect(text.toLowerCase()).not.toContain('artificial intelligence');
  });

  it('uses the Google Play account on Android', () => {
    const text = subscriptionDisclosure('android');
    expect(text).toContain('your Google Play account');
    expect(text).toContain('Google Play > Payments and subscriptions');
    expect(text).not.toContain('Apple ID');
  });
});