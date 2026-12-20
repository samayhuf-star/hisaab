import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PurchasesPackage } from 'react-native-purchases';
import { Btn, C, F } from '../ui';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { buildOffers, PlanId, PlanOffer, planDetail, purchaseCaption, purchaseCta, subscriptionDisclosure } from '../lib/plans';
import { ANDROID_FREE_WITH_ADS } from '../ads';
import { FREE_BILLS_PER_MONTH, isConfigured, loadPlanOffers, purchaseErrorMessage, purchasePlan, purchaseWasCancelled, restore } from '../premium';

const H = 'Fraunces_700Bold';

function billingPlatform(): 'ios' | 'android' | 'other' {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return 'other';
}

export default function PaywallScreen({ onClose, onUnlocked }: { onClose: () => void; onUnlocked: () => void }) {
  const insets = useSafeAreaInsets();
  const [offers, setOffers] = useState<PlanOffer<PurchasesPackage>[]>(() => buildOffers<PurchasesPackage>([]));
  const [selected, setSelected] = useState<PlanId>('yearly');
  const [ready, setReady] = useState(!isConfigured());
  const [busy, setBusy] = useState(false);
  const offer = offers.find((item) => item.plan.id === selected) ?? offers[0];

  useEffect(() => {
    let active = true;
    loadPlanOffers()
      .then((next) => { if (active) setOffers(next); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  function openLink(url: string) {
    Linking.openURL(url).catch(() => Alert.alert('Link unavailable', 'Could not open that page.'));
  }

  async function buy() {
    if (!offer || busy) return;
    if (!isConfigured()) {
      Alert.alert('Purchases unavailable', 'Purchases are not available in this build.');
      return;
    }
    const pkg = offer.storePackage;
    if (!pkg) {
      Alert.alert('Plan unavailable', 'This plan is not available to purchase yet. Try another plan, or restore a previous purchase.');
      return;
    }
    setBusy(true);
    try {
      const unlocked = await purchasePlan(pkg);
      if (unlocked) onUnlocked();
      else Alert.alert('Premium not active', 'The purchase finished, but Premium is not active yet. Try Restore Purchases.');
    } catch (error) {
      if (!purchaseWasCancelled(error)) Alert.alert('Could not purchase', purchaseErrorMessage(error));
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
          {ANDROID_FREE_WITH_ADS ? 'Remove all ads. Every feature, including unlimited bills, is already free on Android; Premium turns the ads off.' : `Unlimited bills. The free plan includes ${FREE_BILLS_PER_MONTH} bills a month. Parties, items, reports, and backups stay included.`}
        </Text>
        {offers.map((item) => {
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
        {offer && (
          <>
            <Btn label={busy ? 'Please wait…' : purchaseCta(offer)} onPress={buy} disabled={!ready || busy} />
            <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.ink, textAlign: 'center' }}>{purchaseCaption(offer)}</Text>
          </>
        )}
        {!ready && <ActivityIndicator color={C.green} />}
        <Text style={{ fontFamily: F.reg, fontSize: 13, color: C.ink, lineHeight: 19 }}>{subscriptionDisclosure(billingPlatform())}</Text>
        <Btn kind="ghost" label="Restore Purchases" onPress={onRestore} disabled={busy} />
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
