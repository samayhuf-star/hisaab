import { Platform } from 'react-native';
type Presenter = () => Promise<boolean>;

let presenter: Presenter | null = null;

export function setPaywallPresenter(next: Presenter | null) {
  presenter = next;
}

/** Opens the in-app paywall. Resolves true when Premium is unlocked. */
export function presentPaywall(): Promise<boolean> {
  // Android is 100% free with ads: never present a paywall; the caller continues as allowed.
  if (Platform.OS === 'android') return Promise.resolve(true);
  if (!presenter) return Promise.resolve(false);
  return presenter();
}
