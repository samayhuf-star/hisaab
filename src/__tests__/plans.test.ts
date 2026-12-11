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
  it('shows four fallback prices when the store returned nothing', () => {
    const offers = buildOffers([]);
    expect(offers.map((offer) => offer.plan.id)).toEqual(['weekly', 'monthly', 'yearly', 'lifetime']);
    expect(offers.map((offer) => offer.priceLabel)).toEqual(['$2.99/week', '$5.99/month', '$29.99/year', '$39.99 one-time']);
    expect(offers.find((o) => o.plan.id === 'weekly')?.trialDays).toBeNull();
    expect(offers.find((o) => o.plan.id === 'monthly')?.trialDays).toBeNull();
    expect(offers.find((o) => o.plan.id === 'yearly')?.trialDays).toBe(7);
    expect(offers.find((o) => o.plan.id === 'lifetime')?.trialDays).toBeNull();
  });

  it('offers lifetime app trial copy when eligible', () => {
    const offers = buildOffers([], { lifetimeAppTrialAvailable: true });
    const life = offers.find((o) => o.plan.id === 'lifetime');
    expect(life?.usesAppTrial).toBe(true);
    expect(life?.trialDays).toBe(7);
    expect(purchaseCta(life!)).toBe('Start 7-day free trial');
    expect(purchaseCaption(life!)).toBe('7 days free, then $39.99 one-time. Does not renew.');
    expect(planDetail(life!)).toContain('7 days free, then $39.99 one-time');
  });

  it('yearly alone uses store trial when eligible', () => {
    const yearly = product({
      productId: 'hisaab_yearly',
      priceString: '$29.99',
      introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 },
    });
    const offers = buildOffers([yearly], { introEligible: true });
    const y = offers.find((item) => item.plan.id === 'yearly');
    const m = offers.find((item) => item.plan.id === 'monthly');
    expect(y?.trialDays).toBe(7);
    expect(m?.trialDays).toBeNull();
    expect(freeTrialDays({ price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 })).toBe(7);
  });

  it('keeps live App Store product ids', () => {
    expect(PLANS.find((plan) => plan.id === 'weekly')?.productIds).toEqual(['hisaab_weekly']);
    expect(PLANS.find((plan) => plan.id === 'monthly')?.productIds).toEqual(['hisaab_monthly']);
    expect(PLANS.find((plan) => plan.id === 'yearly')?.productIds).toEqual(expect.arrayContaining(['hisaab_yearly', 'hisaab_annual']));
    expect(PLANS.find((plan) => plan.id === 'lifetime')?.productIds).toEqual(['hisaab_lifetime']);
  });
});

describe('subscription disclosure', () => {
  it('mentions yearly and lifetime trial behavior', () => {
    const text = subscriptionDisclosure('ios');
    expect(text).toContain('yearly');
    expect(text).toContain('7-day');
    expect(text).toContain('lifetime');
    expect(text.toLowerCase()).not.toContain('revenuecat');
  });
});