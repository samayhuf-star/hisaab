import { hasPremium } from '../premium';
import { presentPaywall } from '../paywallBridge';

let reportsPromptedThisSession = false;

export async function maybeShowReportsPaywall(): Promise<void> {
  if (reportsPromptedThisSession) return;
  reportsPromptedThisSession = true;
  if (await hasPremium()) return;
  await presentPaywall('reports');
}