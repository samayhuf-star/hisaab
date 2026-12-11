import type { PaywallContext } from './analytics';

type Presenter = (ctx: PaywallContext) => Promise<boolean>;

let presenter: Presenter | null = null;

export function setPaywallPresenter(next: Presenter | null) {
  presenter = next;
}

/** Opens the in-app paywall. Resolves true when Premium is unlocked. */
export function presentPaywall(ctx: PaywallContext = { placement: 'settings' }): Promise<boolean> {
  if (!presenter) return Promise.resolve(false);
  return presenter(ctx);
}