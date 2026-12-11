let sessionAutomaticPaywallShown = false;

export function markAutomaticPaywallShownThisSession(): void {
  sessionAutomaticPaywallShown = true;
}

/** @returns true if this is the first automatic paywall this session */
export function tryConsumeAutomaticPaywallSlot(): boolean {
  if (sessionAutomaticPaywallShown) return false;
  sessionAutomaticPaywallShown = true;
  return true;
}