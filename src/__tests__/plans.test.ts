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
    expect(offers.every((offer) => !offer.live)).toBe(true);
    expect(offers.find((o) => o.plan.id === 'weekly')?.trialDays).toBeNull();
    expect(offers.find((o) => o.plan.id === 'monthly')?.trialDays).toBeNull();
    expect(offers.find((o) => o.plan.id === 'yearly')?.trialDays).toBe(7);
    expect(offers.find((o) => o.plan.id === 'lifetime')?.trialDays).toBeNull();
  });

  it('uses store prices and only yearly shows a trial when eligible', () => {
    const weekly = product({ productId: 'hisaab_weekly', priceString: '₹249' });
    const yearly = product({
      productId: 'hisaab_yearly',
      priceString: '$29.99',
      introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 },
    });
    const offers = buildOffers([weekly, yearly], { introEligible: true });
    const w = offers.find((item) => item.plan.id === 'weekly');
    const y = offers.find((item) => item.plan.id === 'yearly');
    expect(w?.priceLabel).toBe('₹249/week');
    expect(w?.trialDays).toBeNull();
    expect(y?.trialDays).toBe(7);
    expect(freeTrialDays({ price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 })).toBe(7);
    expect(purchaseCta(y!)).toBe('Start 7-day free trial');
    expect(purchaseCta(w!)).toBe('Subscribe Weekly');
  });

  it('does not call a paid intro a free trial on yearly', () => {
    const monthly = product({
      productId: 'hisaab_monthly',
      priceString: '$5.99',
      introPrice: { price: 0.99, periodUnit: 'DAY', periodNumberOfUnits: 7 },
    });
    const offer = buildOffers([monthly], { introEligible: true }).find((item) => item.plan.id === 'monthly');
    expect(offer?.trialDays).toBeNull();
    expect(purchaseCta(offer!)).toBe('Subscribe Monthly');
  });

  it('maps products by product id across all plans', () => {
    const offers = buildOffers(
      [
        product({ productId: 'hisaab_weekly', priceString: '$2.99' }),
        product({ productId: 'hisaab_monthly', priceString: '$5.99' }),
        product({ productId: 'hisaab_yearly', priceString: '$29.99' }),
        product({ productId: 'hisaab_lifetime', priceString: '$39.99' }),
      ],
      { introEligible: false },
    );
    expect(offers.find((offer) => offer.plan.id === 'lifetime')?.amount).toBe('$39.99');
    const life = offers.find((offer) => offer.plan.id === 'lifetime');
    expect(planDetail(life!)).toBe('One-time purchase. Does not renew.');
    expect(purchaseCta(life!)).toBe('Buy Lifetime');
    expect(purchaseCaption(life!)).toBe('$39.99 one-time. Does not renew.');
  });

  it('keeps live App Store product ids', () => {
    expect(PLANS.find((plan) => plan.id === 'weekly')?.productIds).toEqual(['hisaab_weekly']);
    expect(PLANS.find((plan) => plan.id === 'monthly')?.productIds).toEqual(['hisaab_monthly']);
    expect(PLANS.find((plan) => plan.id === 'yearly')?.productIds).toEqual(expect.arrayContaining(['hisaab_yearly', 'hisaab_annual']));
    expect(PLANS.find((plan) => plan.id === 'lifetime')?.productIds).toEqual(['hisaab_lifetime']);
  });
});

describe('subscription disclosure', () => {
  it('states yearly trial and lifetime terms', () => {
    const text = subscriptionDisclosure('ios');
    expect(text).toContain('yearly');
    expect(text).toContain('7-day free trial');
    expect(text).toContain('Weekly and monthly');
    expect(text).toContain('your Apple ID');
    expect(text).toContain('Lifetime is a one-time purchase');
    expect(text.toLowerCase()).not.toContain('revenuecat');
  });
});