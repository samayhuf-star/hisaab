import type { PaywallPlacement } from './analytics';

type Presenter = (placement: PaywallPlacement) => Promise<boolean>;

let presenter: Presenter | null = null;

export function setPaywallPresenter(next: Presenter | null) {
  presenter = next;
}

/** Opens the in-app paywall. Resolves true when Premium is unlocked. */
export function presentPaywall(placement: PaywallPlacement = 'other'): Promise<boolean> {
  if (!presenter) return Promise.resolve(false);
  return presenter(placement);
}