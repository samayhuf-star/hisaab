import { getMeta } from '../db';
import { isLifetimeAppTrialActiveNow } from './lifetimeTrial';
import { presentPaywall } from '../paywallBridge';
import type { PaywallContext } from '../analytics';
import { tryConsumeAutomaticPaywallSlot } from './paywallSession';

/** Key actions before an automatic usage paywall (single config constant). */
export const PAYWALL_KEY_ACTIONS_THRESHOLD = 5;

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function isFirstOpenToday(): Promise<boolean> {
  const m = await getMeta();
  const r = await m.getFirstAsync<{ value: string }>("SELECT value FROM kv WHERE key='paywall_daily_date'");
  return r?.value !== todayKey();
}

async function markDailyPaywallShown(): Promise<void> {
  const m = await getMeta();
  await m.runAsync("INSERT OR REPLACE INTO kv(key,value) VALUES('paywall_daily_date', ?)", todayKey());
}

async function getKeyActionCount(): Promise<number> {
  const m = await getMeta();
  const r = await m.getFirstAsync<{ value: string }>("SELECT value FROM kv WHERE key='paywall_key_action_count'");
  return Number(r?.value || 0) || 0;
}

async function setKeyActionCount(n: number): Promise<void> {
  const m = await getMeta();
  await m.runAsync("INSERT OR REPLACE INTO kv(key,value) VALUES('paywall_key_action_count', ?)", String(n));
}

async function buildAutomaticContext(placement: PaywallContext['placement']): Promise<PaywallContext> {
  const { shouldPreselectLifetimeOnPaywall } = await import('../premium');
  const ctx: PaywallContext = { placement };
  if (await shouldPreselectLifetimeOnPaywall()) ctx.initialPlanId = 'lifetime';
  return ctx;
}

async function userHasPremium(): Promise<boolean> {
  if (await isLifetimeAppTrialActiveNow()) return true;
  const { hasStorePremium } = await import('../premium');
  return hasStorePremium();
}

/** Daily or usage-based paywall for users without paid premium (max once per session). */
export async function maybeShowRetentionPaywall(): Promise<void> {
  if (await userHasPremium()) return;

  const dailyDue = await isFirstOpenToday();
  const actions = await getKeyActionCount();
  const usageDue = actions >= PAYWALL_KEY_ACTIONS_THRESHOLD;
  if (!dailyDue && !usageDue) return;
  if (!tryConsumeAutomaticPaywallSlot()) return;

  const placement = dailyDue ? 'daily' : 'usage';
  await presentPaywall(await buildAutomaticContext(placement));
  if (dailyDue) await markDailyPaywallShown();
  if (usageDue) await setKeyActionCount(0);
}

/** Call after meaningful in-app actions (bill saved, party/item added, etc.). */
export async function recordKeyAction(): Promise<void> {
  if (await userHasPremium()) return;
  const next = (await getKeyActionCount()) + 1;
  await setKeyActionCount(next);
  if (next < PAYWALL_KEY_ACTIONS_THRESHOLD) return;
  await maybeShowRetentionPaywall();
}