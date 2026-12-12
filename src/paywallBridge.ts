type Presenter = (source?: string) => Promise<boolean>;

let presenter: Presenter | null = null;

export function setPaywallPresenter(next: Presenter | null) {
  presenter = next;
}

/** Opens the in-app paywall. Resolves true when Premium is unlocked. */
export function presentPaywall(source?: string): Promise<boolean> {
  if (!presenter) return Promise.resolve(false);
  return presenter(source);
}
