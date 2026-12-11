import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, C, F } from '../ui';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { PlanId, PlanOffer, planDetail, purchaseCaption, purchaseCta, subscriptionDisclosure } from '../lib/plans';
import {
  FREE_BILLS_PER_MONTH,
  isConfigured,
  loadPlanOffers,
  purchaseErrorMessage,
  purchasePlan,
  purchaseWasCancelled,
  restore,
} from '../premium';
import { logPaywallView, logPurchaseAttempt, logPurchaseFail, type PaywallPlacement } from '../analytics';

const H = 'Fraunces_700Bold';

function billingPlatform(): 'ios' | 'android' | 'other' {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return 'other';
}

export default function PaywallScreen({
  placement,
  onClose,
  onUnlocked,
}: {
  placement: PaywallPlacement;
  onClose: () => void;
  onUnlocked: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [offers, setOffers] = useState<PlanOffer[]>([]);
  const [selected, setSelected] = useState<PlanId>('yearly');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const offer = offers.find((item) => item.plan.id === selected) ?? offers[0];
  const liveOffers = offers.filter((o) => o.live);
  const hasLiveProducts = liveOffers.length > 0;

  const refresh = useCallback(async () => {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
      setLoadState('error');
      setLoadError('In-app purchases are not available on this platform.');
      setOffers([]);
      return;
    }
    setLoadState('loading');
    setLoadError('');
    try {
      const next = await loadPlanOffers();
      setOffers(next);
      const anyLive = next.some((o) => o.live);
      setLoadState(anyLive ? 'ready' : 'error');
      if (!anyLive) {
        setLoadError(
          'We could not load subscription prices from the App Store. Check your connection and try again.',
        );
      }
    } catch (e) {
      setOffers([]);
      setLoadState('error');
      setLoadError(e instanceof Error ? e.message : 'Could not load products.');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void logPaywallView(placement);
    void (async () => {
      if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
        if (!cancelled) {
          setLoadState('error');
          setLoadError('In-app purchases are not available on this platform.');
          setOffers([]);
        }
        return;
      }
      if (!cancelled) {
        setLoadState('loading');
        setLoadError('');
      }
      try {
        const next = await loadPlanOffers();
        if (cancelled) return;
        setOffers(next);
        const anyLive = next.some((o) => o.live);
        setLoadState(anyLive ? 'ready' : 'error');
        if (!anyLive) {
          setLoadError(
            'We could not load subscription prices from the App Store. Check your connection and try again.',
          );
        }
      } catch (e) {
        if (cancelled) return;
        setOffers([]);
        setLoadState('error');
        setLoadError(e instanceof Error ? e.message : 'Could not load products.');
      }
    })();
    return () => { cancelled = true; };
  }, [placement]);

  function openLink(url: string) {
    Linking.openURL(url).catch(() => Alert.alert('Link unavailable', 'Could not open that page.'));
  }

  async function buy() {
    if (!offer || busy || loadState !== 'ready') return;
    if (!isConfigured()) {
      Alert.alert('Purchases unavailable', 'Purchases are not available in this build.');
      return;
    }
    if (!offer.storeProduct || !offer.resolvedProductId) {
      Alert.alert('Plan unavailable', 'This plan is not available to purchase yet. Try another plan, or restore a previous purchase.');
      return;
    }
    const productId = offer.resolvedProductId;
    setBusy(true);
    await logPurchaseAttempt(productId);
    try {
      const unlocked = await purchasePlan(offer);
      if (unlocked) onUnlocked();
      else {
        await logPurchaseFail(productId, 'not_active');
        Alert.alert('Premium not active', 'The purchase finished, but Premium is not active yet. Try Restore Purchases.');
      }
    } catch (error) {
      if (!purchaseWasCancelled(error)) {
        await logPurchaseFail(productId, purchaseErrorMessage(error));
        Alert.alert('Could not purchase', purchaseErrorMessage(error));
      }
    } finally {
      setBusy(false);
    }
  }

  async function onRestore() {
    if (busy) return;
    if (!isConfigured()) {
      Alert.alert('Purchases unavailable', 'Purchases are not available in this build.');
      return;
    }
    setBusy(true);
    try {
      const restored = await restore();
      if (restored) onUnlocked();
      else if (restored === false) Alert.alert('Nothing to restore', 'No previous Premium purchase was found for this store account.');
      else Alert.alert('Could not restore', 'Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text style={{ fontFamily: H, fontSize: 28, color: C.ink, flex: 1 }} accessibilityRole="header">Hisaab Premium</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={{ minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.semi, fontSize: 16, color: C.muted }}>Close</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 24, gap: 12 }}>
        <Text style={{ fontFamily: F.reg, fontSize: 16, color: C.muted, lineHeight: 23 }}>
          Unlimited bills. The free plan includes {FREE_BILLS_PER_MONTH} bills a month. Parties, items, reports, and backups stay included.
        </Text>

        {loadState === 'loading' && (
          <View style={{ paddingVertical: 24, alignItems: 'center', gap: 8 }}>
            <ActivityIndicator color={C.green} />
            <Text style={{ fontFamily: F.reg, fontSize: 14, color: C.muted }}>Loading plans from the App Store…</Text>
          </View>
        )}

        {loadState === 'error' && (
          <View style={{ borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, padding: 16, gap: 10 }}>
            <Text style={{ fontFamily: F.semi, fontSize: 16, color: C.ink }}>Could not load plans</Text>
            <Text style={{ fontFamily: F.reg, fontSize: 14, color: C.muted, lineHeight: 20 }}>{loadError}</Text>
            <Btn label="Try again" onPress={() => { void refresh(); }} disabled={busy} />
          </View>
        )}

        {hasLiveProducts && offers.map((item) => {
          if (!item.live) return null;
          const on = item.plan.id === offer?.plan.id;
          return (
            <Pressable
              key={item.plan.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${item.plan.title}, ${item.plan.lengthLabel}, ${item.priceLabel}. ${planDetail(item)}`}
              onPress={() => setSelected(item.plan.id)}
              style={{ borderRadius: 16, borderWidth: 2, borderColor: on ? C.green : C.border, backgroundColor: on ? C.greenSoft : C.card, padding: 14, gap: 4 }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ink }}>{item.plan.title}</Text>
                <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{item.priceLabel}</Text>
              </View>
              <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.greenDark }}>
                {item.plan.cadence ? 'Auto-renewable subscription' : 'One-time purchase'} · {item.plan.lengthLabel}
              </Text>
              <Text style={{ fontFamily: F.reg, fontSize: 14, color: C.ink, lineHeight: 20 }}>{planDetail(item)}</Text>
            </Pressable>
          );
        })}

        {loadState === 'ready' && !hasLiveProducts && (
          <Text style={{ fontFamily: F.reg, fontSize: 14, color: C.muted }}>No purchasable plans are available right now.</Text>
        )}

        {offer?.live && loadState === 'ready' && (
          <>
            <Btn label={busy ? 'Please wait…' : purchaseCta(offer)} onPress={buy} disabled={busy || !offer.storeProduct} />
            <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.ink, textAlign: 'center' }}>{purchaseCaption(offer)}</Text>
          </>
        )}

        <Text style={{ fontFamily: F.reg, fontSize: 13, color: C.ink, lineHeight: 19 }}>{subscriptionDisclosure(billingPlatform())}</Text>
        <Btn kind="ghost" label="Restore Purchases" onPress={onRestore} disabled={busy || loadState === 'loading'} />
        <View style={{ flexDirection: 'row', gap: 16, justifyContent: 'center' }}>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => openLink(TERMS_URL)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.green }}>Terms of Use</Text>
          </Pressable>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => openLink(PRIVACY_URL)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.green }}>Privacy Policy</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}