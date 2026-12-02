import {
  buildOffers,
  collectPackages,
  freeTrialDays,
  PLANS,
  planDetail,
  purchaseCaption,
  purchaseCta,
  StorePackageLike,
  subscriptionDisclosure,
} from '../lib/plans';

function pkg(input: {
  identifier: string;
  packageType: string;
  productId: string;
  priceString: string;
  introPrice?: StorePackageLike['product']['introPrice'];
}): StorePackageLike {
  return {
    identifier: input.identifier,
    packageType: input.packageType,
    product: {
      identifier: input.productId,
      priceString: input.priceString,
      introPrice: input.introPrice ?? null,
    },
  };
}

describe('plan offers', () => {
  it('shows the four fallback prices and a 7-day trial on each subscription', () => {
    const offers = buildOffers([]);
    expect(offers.map((offer) => offer.plan.id)).toEqual(['weekly', 'monthly', 'yearly', 'lifetime']);
    expect(offers.map((offer) => offer.priceLabel)).toEqual(['$2.99/week', '$5.99/month', '$29.99/year', '$39.99 one-time']);
    expect(offers.map((offer) => offer.live)).toEqual([false, false, false, false]);
    expect(offers.map((offer) => offer.trialDays)).toEqual([7, 7, 7, null]);
    for (const offer of offers) {
      if (offer.plan.id === 'lifetime') {
        expect(planDetail(offer)).toBe('One-time purchase. Does not renew.');
        expect(purchaseCta(offer)).toBe('Buy Lifetime');
        expect(purchaseCaption(offer)).toBe('$39.99 one-time. Does not renew.');
      } else {
        expect(planDetail(offer)).toBe(`7-day free trial, then ${offer.priceLabel}. Auto-renews until you cancel.`);
        expect(purchaseCta(offer)).toBe('Start 7-day free trial');
        expect(purchaseCaption(offer)).toBe(`Then ${offer.priceLabel}. Cancel anytime before the trial ends.`);
      }
    }
  });

  it('uses the store price and keeps a free week as a 7-day trial', () => {
    const weekly = pkg({
      identifier: '$rc_weekly',
      packageType: 'WEEKLY',
      productId: 'hisaab_weekly',
      priceString: '₹249',
      introPrice: { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 },
    });
    const offer = buildOffers([weekly]).find((item) => item.plan.id === 'weekly');
    expect(offer?.live).toBe(true);
    expect(offer?.priceLabel).toBe('₹249/week');
    expect(offer?.trialDays).toBe(7);
    expect(freeTrialDays({ price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 })).toBe(7);
  });

  it('does not call a paid intro a free trial', () => {
    const monthly = pkg({
      identifier: '$rc_monthly',
      packageType: 'MONTHLY',
      productId: 'hisaab_monthly',
      priceString: '$5.99',
      introPrice: { price: 0.99, periodUnit: 'DAY', periodNumberOfUnits: 7 },
    });
    const offer = buildOffers([monthly]).find((item) => item.plan.id === 'monthly');
    expect(offer?.trialDays).toBeNull();
    expect(planDetail(offer!)).toBe('Renews automatically at $5.99/month until you cancel.');
    expect(purchaseCta(offer!)).toBe('Subscribe Monthly');
  });

  it('maps package type, RevenueCat package id, and product id', () => {
    const offers = buildOffers([
      pkg({ identifier: 'custom_week', packageType: 'WEEKLY', productId: 'other', priceString: '$3.00' }),
      pkg({ identifier: '$rc_monthly', packageType: 'CUSTOM', productId: 'other', priceString: '$6.00' }),
      pkg({ identifier: 'custom_year', packageType: 'CUSTOM', productId: 'hisaab_yearly', priceString: '$30.00' }),
      pkg({ identifier: '$rc_lifetime', packageType: 'LIFETIME', productId: 'hisaab_lifetime', priceString: '$40.00' }),
    ]);
    expect(offers.find((offer) => offer.plan.id === 'weekly')?.amount).toBe('$3.00');
    expect(offers.find((offer) => offer.plan.id === 'monthly')?.amount).toBe('$6.00');
    expect(offers.find((offer) => offer.plan.id === 'yearly')?.amount).toBe('$30.00');
    expect(offers.find((offer) => offer.plan.id === 'lifetime')?.amount).toBe('$40.00');
  });

  it('prefers the current offering when the same plan exists twice', () => {
    const current = pkg({ identifier: '$rc_annual', packageType: 'ANNUAL', productId: 'hisaab_yearly', priceString: '$29.99' });
    const other = pkg({ identifier: 'annual_old', packageType: 'ANNUAL', productId: 'hisaab_annual', priceString: '$79.00' });
    const packages = collectPackages({
      current: { availablePackages: [current] },
      all: {
        default: { availablePackages: [current] },
        value: { availablePackages: [other] },
      },
    });
    expect(buildOffers(packages).find((offer) => offer.plan.id === 'yearly')?.amount).toBe('$29.99');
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
