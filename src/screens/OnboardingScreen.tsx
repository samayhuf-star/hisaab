import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Rect, Path, Circle, Line } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, Btn, Field } from '../ui';
import { finishOnboarding, renameFirm, activeFirm, setSetting } from '../db';
import { isValidGstin } from '../lib/gst';
import { hasPremium } from '../premium';
import { presentPaywall } from '../paywallBridge';

const H = 'Fraunces_700Bold';
const TYPES = ['Shop or retail', 'Wholesale', 'Services', 'Manufacturing', 'Food and drink', 'Something else'];

export const ONBOARDING_PAGE_COUNT = 9;

type StoryPage = { kind: 'story'; title: string; body: string; hero: number };
type TypePage = { kind: 'type' };
type DetailsPage = { kind: 'details' };
type OnboardingPage = StoryPage | TypePage | DetailsPage;

const PAGES: OnboardingPage[] = [
  {
    kind: 'story',
    hero: 0,
    title: 'GST billing for small shops',
    body: 'Hisaab helps you make proper bills with GST, totals, and a clean PDF you can share in seconds.',
  },
  {
    kind: 'story',
    hero: 1,
    title: 'Bill the way you talk',
    body: 'Say or type "Gupta ji ko 20 bulb ka bill". Hisaab fills items, rates, GST and the total.',
  },
  {
    kind: 'story',
    hero: 2,
    title: 'Send it. Get paid.',
    body: 'Share on WhatsApp with a UPI link and QR. Mark the bill paid when the money lands.',
  },
  {
    kind: 'story',
    hero: 0,
    title: 'Works offline',
    body: 'Your hisaab stays on your phone. Export backups anytime — no cloud account required.',
  },
  {
    kind: 'story',
    hero: 1,
    title: 'Parties, items, stock',
    body: 'Save customers and suppliers, item rates with HSN, and stock that updates when you bill.',
  },
  {
    kind: 'story',
    hero: 2,
    title: 'Reports you can trust',
    body: 'See sales, purchases, and dues for the month. Built for the way small businesses actually work.',
  },
  {
    kind: 'story',
    hero: 0,
    title: '50 bills free every month',
    body: 'Core features stay free. Premium unlocks unlimited bills — weekly, monthly, yearly, or lifetime.',
  },
  { kind: 'type' },
  { kind: 'details' },
];

function Hero({ kind }: { kind: number }) {
  return (
    <Svg width={240} height={190} viewBox="0 0 240 190">
      <Rect x="30" y="14" width="150" height="162" rx="14" fill="#fff" stroke={C.border} strokeWidth="2" />
      <Rect x="46" y="32" width="70" height="8" rx="4" fill={C.green} />
      <Line x1="46" y1="62" x2="160" y2="62" stroke={C.border} strokeWidth="2" />
      <Line x1="46" y1="82" x2="160" y2="82" stroke={C.border} strokeWidth="2" />
      <Line x1="46" y1="102" x2="160" y2="102" stroke={C.border} strokeWidth="2" />
      <Rect x="46" y="128" width="64" height="12" rx="6" fill={C.greenSoft} />
      {kind === 0 && <><Circle cx="188" cy="60" r="30" fill={C.green} /><Path d="M174 60h28M190 48v24" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></>}
      {kind === 1 && <><Circle cx="188" cy="60" r="30" fill={C.green} /><Path d="M174 60l10 10 18-20" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" /></>}
      {kind === 2 && <><Circle cx="188" cy="60" r="30" fill={C.green} /><Rect x="177" y="52" width="22" height="18" rx="4" stroke="#fff" strokeWidth="4" fill="none" /><Path d="M182 52v-4a6 6 0 0 1 12 0v4" stroke="#fff" strokeWidth="4" fill="none" /></>}
    </Svg>
  );
}

async function showStepPaywall(screenIndex: number) {
  if (await hasPremium()) return;
  await presentPaywall({ placement: 'onboarding', screenIndex });
}

export default function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [type, setType] = useState(0);
  const [name, setName] = useState('');
  const [gstin, setGstin] = useState('');
  const [upi, setUpi] = useState('');
  const [err, setErr] = useState('');

  const pad = { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 };

  async function leaveStep(nextStep: number) {
    await showStepPaywall(step);
    setStep(nextStep);
  }

  async function finish() {
    const g = gstin.trim().toUpperCase();
    if (!name.trim()) { setErr('Enter your business name.'); return; }
    if (g && !isValidGstin(g)) { setErr('This GSTIN does not look valid. Fix it or leave it empty.'); return; }
    await setSetting('business_name', name.trim());
    await setSetting('business_type', TYPES[type]);
    await setSetting('gstin', g);
    await setSetting('state_code', g ? g.slice(0, 2) : '');
    await setSetting('upi_id', upi.trim());
    const f = await activeFirm();
    await renameFirm(f.id, name.trim());
    await finishOnboarding();
    await showStepPaywall(step);
    if (!(await hasPremium())) {
      await presentPaywall({ placement: 'post_onboarding' });
    }
    onDone();
  }

  const page = PAGES[step];

  if (page.kind === 'story') {
    const isLastStory = step === 6;
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingHorizontal: 24, ...pad }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
          <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.muted }}>{step + 1} of {ONBOARDING_PAGE_COUNT}</Text>
          {step < 6 && (
            <Pressable accessibilityRole="button" onPress={() => { void leaveStep(7); }} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.semi, color: C.muted }}>Skip</Text>
            </Pressable>
          )}
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 }}>
          <Hero kind={page.hero} />
          <Text style={{ fontFamily: H, fontSize: 30, color: C.ink, textAlign: 'center', lineHeight: 36 }}>{page.title}</Text>
          <Text style={{ fontFamily: F.reg, fontSize: 16, color: C.muted, textAlign: 'center', lineHeight: 23 }}>{page.body}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 18 }}>
          {PAGES.map((_, i) => (
            <View key={i} style={{ width: i === step ? 22 : 7, height: 7, borderRadius: 4, backgroundColor: i === step ? C.green : C.border }} />
          ))}
        </View>
        <Btn label={isLastStory ? 'Continue' : 'Next'} onPress={() => { void leaveStep(step + 1); }} />
      </View>
    );
  }

  if (page.kind === 'type') {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingHorizontal: 24, ...pad }}>
        <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.muted, marginBottom: 8 }}>{step + 1} of {ONBOARDING_PAGE_COUNT}</Text>
        <Text style={{ fontFamily: H, fontSize: 30, color: C.ink, marginTop: 4 }}>What do you sell?</Text>
        <Text style={{ fontFamily: F.reg, fontSize: 15, color: C.muted, marginTop: 6, marginBottom: 18 }}>This only sets sensible defaults. You can change anything later.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, flex: 1 }}>
          {TYPES.map((t, i) => (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityState={{ selected: type === i }}
              onPress={() => setType(i)}
              style={{ width: '48%', minHeight: 72, borderRadius: 16, padding: 14, justifyContent: 'center', backgroundColor: type === i ? C.greenSoft : C.card, borderWidth: 2, borderColor: type === i ? C.green : C.border }}
            >
              <Text style={{ fontFamily: F.semi, fontSize: 15, color: type === i ? C.greenDark : C.ink }}>{t}</Text>
            </Pressable>
          ))}
        </View>
        <Btn label="Continue" onPress={() => { void leaveStep(step + 1); }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, gap: 14, ...pad }} keyboardShouldPersistTaps="handled">
        <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.muted }}>{step + 1} of {ONBOARDING_PAGE_COUNT}</Text>
        <Text style={{ fontFamily: H, fontSize: 30, color: C.ink, marginTop: 4 }}>Your business</Text>
        <Text style={{ fontFamily: F.reg, fontSize: 15, color: C.muted }}>Only the name is needed. GSTIN and UPI ID make your bills complete.</Text>
        <Field label="Business name" value={name} onChangeText={(t) => { setName(t); setErr(''); }} placeholder="Sharma Electricals" />
        <Field label="GSTIN (optional)" value={gstin} onChangeText={(t) => { setGstin(t); setErr(''); }} autoCapitalize="characters" placeholder="09ABCDE1234F1Z5" />
        <Field label="UPI ID (optional)" value={upi} onChangeText={setUpi} autoCapitalize="none" placeholder="shop@upi" />
        {!!err && <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.due }}>{err}</Text>}
        <Btn label="Start billing" onPress={() => { void finish(); }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}