import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { C, F, Btn, Field, Card, StatePicker, useLive } from '../ui';
import { findPartyExact, getParty, listParties, recordPayment, saveItem, saveParty, getSetting, setSetting, renameFirm, listFirms, today, activeFirm, addFirm, switchFirm } from '../db';
import { enableDueReminders, refreshDueReminder } from '../lib/reminders';
import { isValidGstin } from '../lib/gst';
import { isIsoDate } from '../lib/ledger';
import { stateCodeFromGstin, stateLabel } from '../lib/states';
import { openCustomerCenter, openPaywall, restore } from '../premium';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { subscriptionDisclosure } from '../lib/plans';
import { onScan } from '../lib/scan';

const Wrap = ({ children }: { children: React.ReactNode }) => (
  <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
  </KeyboardAvoidingView>
);

export function AddPartyScreen({ navigation, route }: any) {
  const pre = route?.params?.prefill || {};
  const editId: number | undefined = route?.params?.partyId;
  const [name, setName] = useState<string>(pre.name || ''); const [phone, setPhone] = useState<string>(pre.phone || '');
  const [email, setEmail] = useState<string>(pre.email || ''); const [gstin, setGstin] = useState<string>(pre.gstin || '');
  const [address, setAddress] = useState<string>(pre.address || '');
  const [stateCode, setStateCode] = useState<string>(pre.state_code || '');
  const [hasGst, setHasGst] = useState<boolean | null>(pre.gstRegistered ?? null);
  const [pct, setPct] = useState<string>(String(pre.gstPercent ?? 18));
  const [kind, setKind] = useState<'customer' | 'supplier'>(pre.kind || 'customer');
  React.useEffect(() => {
    if (!editId) return;
    getParty(editId).then((p) => {
      if (!p) return;
      setName(p.name); setPhone(p.phone); setEmail(p.email || ''); setGstin(p.gstin); setAddress(p.address || '');
      setStateCode(p.state_code || stateCodeFromGstin(p.gstin)); setHasGst(!!p.gst_registered); setPct(String(p.gst_percent ?? 18));
      setKind(p.kind === 'supplier' ? 'supplier' : 'customer');
    });
  }, [editId]);
  // A valid GSTIN already tells the state: fill the dropdown from it.
  const onGstin = (v: string) => {
    const g = v.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
    setGstin(g);
    const st = g.length >= 2 ? stateCodeFromGstin(g) : '';
    if (st) setStateCode(st);
  };
  const chip = (on: boolean) => ({ minHeight: 44, paddingHorizontal: 16, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: 12, backgroundColor: on ? C.greenSoft : C.card, borderWidth: 1, borderColor: on ? C.green : C.border });
  async function save() {
    if (!name.trim()) return Alert.alert('Name needed');
    if (hasGst === null) return Alert.alert('GST?', 'Tell us whether this party has GST: tap Yes or No.');
    const g = gstin.trim().toUpperCase();
    if (hasGst && g && !isValidGstin(g)) return Alert.alert('Check GSTIN', 'This GSTIN does not look valid (15 characters, for example 09AAGPK4470N1Z8). Fix it or leave it empty.');
    const ph = phone.replace(/[\s-]/g, '');
    if (ph && !/^\+?\d{8,15}$/.test(ph)) return Alert.alert('Check phone', 'Enter the phone number with digits only.');
    const e = email.trim();
    if (e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return Alert.alert('Check email', 'This email does not look right.');
    const dup = await findPartyExact(name);
    if (dup && dup.id !== editId) return Alert.alert('Already saved', `"${dup.name}" is already in your parties.`);
    const rate = Math.max(0, Math.min(40, parseFloat(pct) || 0));
    const st = hasGst && g ? g.slice(0, 2) : stateCode; // the GSTIN decides the state when there is one
    await saveParty({
      id: editId, name: name.trim().replace(/\s+/g, ' '), kind, phone: ph, email: e, gstin: hasGst ? g : '', state_code: st, address: address.trim(),
      gst_registered: hasGst ? 1 : 0, gst_percent: hasGst ? rate : 0,
    });
    navigation.goBack();
  }
  return (
    <Wrap>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['customer', 'supplier'] as const).map((k) => (
          <Pressable key={k} accessibilityRole="button" onPress={() => setKind(k)} style={[chip(kind === k), { flex: 1 }]}>
            <Text style={{ fontFamily: F.semi, color: kind === k ? C.green : C.ink }}>{k === 'customer' ? 'Customer' : 'Supplier'}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="Name" value={name} onChangeText={setName} />
      <Field label="Mobile number (WhatsApp)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Email (to send bills)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Address" value={address} onChangeText={setAddress} multiline placeholder="Shop / building, street, city, PIN" style={{ minHeight: 76, paddingTop: 10, textAlignVertical: 'top' }} />
      <StatePicker label="State" value={stateCode} onChange={setStateCode} hint="Decides IGST (other state) or CGST + SGST (your state) on bills." />
      <Text style={{ fontFamily: F.semi, color: C.ink, marginTop: 4 }}>Does this party have GST?</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={() => setHasGst(true)} style={[chip(hasGst === true), { flex: 1 }]}><Text style={{ fontFamily: F.semi, color: hasGst === true ? C.green : C.ink }}>Yes, has GST</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => setHasGst(false)} style={[chip(hasGst === false), { flex: 1 }]}><Text style={{ fontFamily: F.semi, color: hasGst === false ? C.green : C.ink }}>No GST</Text></Pressable>
      </View>
      {hasGst === true && (
        <>
          <Field label="Party GSTIN (optional)" value={gstin} onChangeText={onGstin} autoCapitalize="characters" placeholder="e.g. 09AAGPK4470N1Z8" />
          {gstin.length === 15 && (
            <Text style={{ fontFamily: F.semi, fontSize: 12, color: isValidGstin(gstin) ? C.green : C.due }}>{isValidGstin(gstin) ? `GSTIN looks valid · ${stateLabel(stateCodeFromGstin(gstin))}` : 'GSTIN format is not valid'}</Text>
          )}
          <Text style={{ fontFamily: F.semi, color: C.ink }}>GST rate on bills</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {['5', '12', '18', '28'].map((r) => (
              <Pressable key={r} accessibilityRole="button" onPress={() => setPct(r)} style={chip(pct === r)}><Text style={{ fontFamily: F.semi, color: pct === r ? C.green : C.ink }}>{r}%</Text></Pressable>
            ))}
          </View>
          <Field label="Other rate %" value={pct} onChangeText={setPct} keyboardType="decimal-pad" />
        </>
      )}
      {hasGst === false && <Text style={{ fontFamily: F.reg, color: C.muted }}>Bills for this party will be a Bill of supply with no GST.</Text>}
      <Btn label={editId ? 'Save changes' : 'Save party'} onPress={save} />
    </Wrap>
  );
}

export function AddItemScreen({ navigation }: any) {
  const [name, setName] = useState(''); const [hsn, setHsn] = useState(''); const [rate, setRate] = useState(''); const [gst, setGst] = useState('18'); const [stock, setStock] = useState('0'); const [barcode, setBarcode] = useState('');
  async function save() {
    const r = Math.round((parseFloat(rate) || 0) * 100);
    if (!name.trim() || r <= 0) return Alert.alert('Name and rate needed');
    await saveItem({ name: name.trim(), hsn: hsn.trim(), rate_paise: r, gst_percent: parseFloat(gst) || 0, unit: 'pcs', stock: parseFloat(stock) || 0, barcode: barcode.trim() });
    navigation.goBack();
  }
  return (
    <Wrap>
      <Field label="Item name" value={name} onChangeText={setName} />
      <Field label="HSN / SAC (optional)" value={hsn} onChangeText={setHsn} keyboardType="number-pad" />
      <Field label="Rate (₹, before GST)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
      <Field label="GST %" value={gst} onChangeText={setGst} keyboardType="decimal-pad" />
      <Field label="Opening stock" value={stock} onChangeText={setStock} keyboardType="decimal-pad" />
      <Field label="Barcode (optional)" value={barcode} onChangeText={setBarcode} autoCapitalize="none" />
      <Btn kind="ghost" label="Scan barcode" onPress={() => { onScan(setBarcode); navigation.navigate('Scan'); }} />
      <Btn label="Save item" onPress={save} />
    </Wrap>
  );
}

export function PaymentScreen({ navigation, route }: any) {
  const presetParty: number | undefined = route.params?.partyId;
  const [direction, setDirection] = useState<'in' | 'out'>(route.params?.direction || 'in');
  const parties = useLive(() => listParties(direction === 'in' ? 'customer' : 'supplier'), [] as Awaited<ReturnType<typeof listParties>>);
  const [pid, setPid] = useState<number | null>(presetParty ?? null); const [amt, setAmt] = useState('');
  const [date, setDate] = useState(today());
  const [locked, setLocked] = useState<string>('');
  React.useEffect(() => {
    if (!presetParty) return;
    getParty(presetParty).then((p) => { if (p) { setLocked(p.name); setDirection(p.kind === 'supplier' ? 'out' : 'in'); } });
  }, [presetParty]);
  async function save() {
    const p = Math.round((parseFloat(amt) || 0) * 100);
    if (!pid || p <= 0) return Alert.alert('Pick a party and enter an amount');
    if (!isIsoDate(date)) return Alert.alert('Check date', 'Write the date as YYYY-MM-DD, for example 2026-12-07.');
    await recordPayment({ partyId: pid, amountPaise: p, direction, date });
    navigation.goBack();
  }
  return (
    <Wrap>
      <Text style={{ fontFamily: F.semi, color: C.ink }}>{direction === 'in' ? 'Payment received from' : 'Payment made to'}{locked ? `: ${locked}` : ''}</Text>
      {!locked && parties.length === 0 && <Text style={{ fontFamily: F.reg, color: C.muted }}>No parties yet. Add one first.</Text>}
      {!locked && parties.map((p) => (
        <Pressable key={p.id} accessibilityRole="button" onPress={() => setPid(p.id)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: pid === p.id ? C.greenSoft : C.card, borderWidth: 1, borderColor: pid === p.id ? C.green : C.border }}>
          <Text style={{ fontFamily: F.semi, color: C.ink }}>{p.name}</Text>
        </Pressable>
      ))}
      <Field label="Amount (₹)" value={amt} onChangeText={setAmt} keyboardType="decimal-pad" />
      <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} autoCapitalize="none" />
      <Btn label="Save payment" onPress={save} />
    </Wrap>
  );
}

export function SettingsScreen({ navigation }: any) {
  const keys = ['business_name', 'gstin', 'state_code', 'upi_id', 'phone'] as const;
  const [v, setV] = useState<Record<string, string>>({});
  React.useEffect(() => { Promise.all(keys.map((k) => getSetting(k))).then((a) => setV(Object.fromEntries(keys.map((k, i) => [k, a[i]])))); }, []);
  const set = (k: string) => (t: string) => setV((x) => ({ ...x, [k]: t }));
  const firms = useLive(listFirms, [] as Awaited<ReturnType<typeof listFirms>>);
  const current = useLive(activeFirm, null as Awaited<ReturnType<typeof activeFirm>> | null);
  const theme = useLive(() => getSetting('invoice_theme', 'classic'), 'classic');
  const rem = useLive(() => getSetting('due_reminders'), '');
  const [newFirm, setNewFirm] = useState('');
  async function pickFirm(id: number) { await switchFirm(id); navigation.popToTop(); }
  async function createFirm() {
    if (!newFirm.trim()) return;
    const nm = newFirm.trim(); const id = await addFirm(nm); setNewFirm(''); await switchFirm(id); await setSetting('business_name', nm); navigation.popToTop();
  }
  async function toggleRem() {
    if (rem === '1') { await setSetting('due_reminders', ''); }
    else if (await enableDueReminders()) { await setSetting('due_reminders', '1'); }
    else Alert.alert('Notifications are off', 'Turn them on for Bahi Khaata in your phone settings to get due reminders.');
    await refreshDueReminder();
  }
  async function save() {
    const g = (v.gstin || '').trim().toUpperCase();
    if (g && !isValidGstin(g)) return Alert.alert('Check GSTIN', 'This GSTIN does not look valid.');
    const out: Record<string, string> = { ...v, gstin: g, state_code: g ? g.slice(0, 2) : v.state_code || "" };
    for (const k of keys) await setSetting(k, (out[k] || '').trim());
    if (current && (out.business_name || '').trim()) await renameFirm(current.id, out.business_name);
    navigation.goBack();
  }
  return (
    <Wrap>
      <Field label="Business name" value={v.business_name || ''} onChangeText={set('business_name')} />
      <Field label="Your GSTIN (optional)" value={v.gstin || ''} onChangeText={(t) => setV((x) => ({ ...x, gstin: t.toUpperCase(), state_code: stateCodeFromGstin(t) || x.state_code || '' }))} autoCapitalize="characters" />
      <StatePicker label="Your state" value={stateCodeFromGstin(v.gstin) || v.state_code || ''} onChange={set('state_code')} hint="Taken from your GSTIN when you enter one. Other-state buyers get IGST, same-state buyers get CGST + SGST." />
      <Field label="UPI ID (for payment QR)" value={v.upi_id || ''} onChangeText={set('upi_id')} autoCapitalize="none" />
      <Field label="Business phone" value={v.phone || ''} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Btn label="Save" onPress={save} />
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink, marginTop: 8 }}>Invoice look</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['classic', 'warm', 'mono'] as const).map((t) => (
          <Pressable key={t} accessibilityRole="button" onPress={() => setSetting('invoice_theme', t)} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: theme === t ? C.greenSoft : C.card, borderWidth: 1, borderColor: theme === t ? C.green : C.border }}>
            <Text style={{ fontFamily: F.semi, color: theme === t ? C.green : C.ink }}>{t === 'classic' ? 'Classic' : t === 'warm' ? 'Warm' : 'Mono'}</Text>
          </Pressable>
        ))}
      </View>
      <Btn kind="ghost" label={rem === '1' ? 'Daily due reminder: on' : 'Daily due reminder: off'} onPress={toggleRem} />
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink, marginTop: 8 }}>Your businesses</Text>
      {firms.map((f) => (
        <Pressable key={f.id} accessibilityRole="button" onPress={() => pickFirm(f.id)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: current?.id === f.id ? C.greenSoft : C.card, borderWidth: 1, borderColor: current?.id === f.id ? C.green : C.border }}>
          <Text style={{ fontFamily: F.semi, color: C.ink }}>{f.name}{current?.id === f.id ? '  (open)' : ''}</Text>
        </Pressable>
      ))}
      <Field label="Add another business" value={newFirm} onChangeText={setNewFirm} placeholder="Business name" />
      <Btn kind="ghost" label="Add business" onPress={createFirm} />
      <Card><Text style={{ fontFamily: F.reg, fontSize: 12, color: C.muted }}>All your businesses share the free 50 bills a month.</Text></Card>
      <Btn kind="ghost" label="Bahi Khaata Premium" onPress={openPaywall} />
      <Btn kind="ghost" label="Manage subscription" onPress={openCustomerCenter} />
      <Btn kind="ghost" label="Restore purchases" onPress={async () => { const r = await restore(); Alert.alert(r ? 'Premium restored' : 'Nothing to restore'); }} />
      <Card>
        <Text style={{ fontFamily: F.reg, fontSize: 12, color: C.muted, lineHeight: 18 }}>{subscriptionDisclosure(Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'other')}</Text>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => Linking.openURL(TERMS_URL)}><Text style={{ fontFamily: F.semi, fontSize: 12, color: C.green }}>Terms of Use</Text></Pressable>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => Linking.openURL(PRIVACY_URL)}><Text style={{ fontFamily: F.semi, fontSize: 12, color: C.green }}>Privacy Policy</Text></Pressable>
        </View>
      </Card>
      <Card><Text style={{ fontFamily: F.reg, fontSize: 12, color: C.muted }}>Your data stays on this phone. Use Backup to export a copy.</Text></Card>
    </Wrap>
  );
}
