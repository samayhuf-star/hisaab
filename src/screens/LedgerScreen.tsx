import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { C, F, Btn, Card, Field, useLive } from '../ui';
import { getLedgerSource, getParty, getSetting, today } from '../db';
import { buildLedger, balanceWords, isIsoDate, LedgerSource, RangeKey, rangeFor } from '../lib/ledger';
import { formatRupees } from '../lib/format';
import { ledgerHtml } from '../lib/invoiceHtml';
import { stateLabel } from '../lib/states';

const EMPTY: LedgerSource = { invoices: [], payments: [] };
const CHIPS: [RangeKey, string][] = [['all', 'All dates'], ['month', 'This month'], ['30d', 'Last 30 days'], ['fy', 'This year (Apr-Mar)']];

export default function LedgerScreen({ route, navigation }: any) {
  const partyId = route.params.partyId as number;
  const party = useLive(() => getParty(partyId), null as Awaited<ReturnType<typeof getParty>>);
  const src = useLive(() => getLedgerSource(partyId), EMPTY);
  const biz = useLive(() => getSetting('business_name'), '');
  const theme = useLive(() => getSetting('invoice_theme', 'classic'), 'classic');
  const [range, setRange] = useState<RangeKey>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const fromOk = from === '' || isIsoDate(from);
  const toOk = to === '' || isIsoDate(to);
  const ledger = useMemo(() => buildLedger(src, fromOk ? from : '', toOk ? to : ''), [src, from, to, fromOk, toOk]);
  const all = useMemo(() => buildLedger(src), [src]);
  const pick = (k: RangeKey) => { setRange(k); const r = rangeFor(k, new Date()); setFrom(r.from); setTo(r.to); };
  if (!party) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  const w = balanceWords(all.closingPaise);
  const tone = w.label === 'To pay' ? C.due : C.green;

  async function sharePdf() {
    if (!fromOk || !toOk) { Alert.alert('Check dates', 'Write dates as YYYY-MM-DD, for example 2026-12-07.'); return; }
    const html = ledgerHtml({ biz, theme, party: party!, ledger, from, to });
    try {
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `${party!.name} ledger` });
    } catch (e: any) { Alert.alert('Could not create PDF', String(e?.message || e)); }
  }
  const dr = (p: number) => (p === 0 ? '₹0' : `${formatRupees(Math.abs(p), true)} ${p > 0 ? 'Dr' : 'Cr'}`);
  const cell = (flex: number, align: 'left' | 'right' = 'left') => ({ flex, textAlign: align, fontFamily: F.reg, fontSize: 12, color: C.ink } as const);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Card style={{ gap: 4 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>{party.name}</Text>
        <Text style={{ fontFamily: F.reg, fontSize: 12, color: C.muted }}>
          {[party.phone, stateLabel(party.state_code), party.gstin ? `GSTIN ${party.gstin}` : ''].filter(Boolean).join(' · ') || 'No phone or state saved'}
        </Text>
        {!!party.address && <Text style={{ fontFamily: F.reg, fontSize: 12, color: C.muted }}>{party.address}</Text>}
        <Text style={{ fontFamily: F.num, fontSize: 28, color: tone, marginTop: 6 }}>{formatRupees(w.abs, true)}</Text>
        <Text style={{ fontFamily: F.semi, fontSize: 12, color: tone }}>{w.label === 'To receive' ? 'To receive from this party' : w.label === 'To pay' ? 'To pay to this party' : 'All settled'}</Text>
      </Card>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Record payment" onPress={() => navigation.navigate('PaymentIn', { partyId })} style={{ flex: 1 }} />
        <Btn kind="ghost" label="Share PDF" onPress={sharePdf} style={{ flex: 1 }} />
      </View>
      <Btn kind="ghost" label="Edit party details" onPress={() => navigation.navigate('AddParty', { partyId })} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {CHIPS.map(([k, label]) => (
          <Pressable key={k} accessibilityRole="button" onPress={() => pick(k)} style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 12, backgroundColor: range === k ? C.greenSoft : C.card, borderWidth: 1, borderColor: range === k ? C.green : C.border }}>
            <Text style={{ fontFamily: F.semi, fontSize: 12, color: range === k ? C.green : C.ink }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="From (YYYY-MM-DD)" value={from} onChangeText={(v) => { setFrom(v); setRange('all'); }} autoCapitalize="none" placeholder="2026-04-01" /></View>
        <View style={{ flex: 1 }}><Field label={`To (YYYY-MM-DD)`} value={to} onChangeText={(v) => { setTo(v); setRange('all'); }} autoCapitalize="none" placeholder={today()} /></View>
      </View>
      {(!fromOk || !toOk) && <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.due }}>Dates must look like 2026-12-07. Showing all dates until fixed.</Text>}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', backgroundColor: C.greenSoft, padding: 10, gap: 6 }}>
          <Text style={[cell(1.1), { fontFamily: F.bold }]}>Date</Text>
          <Text style={[cell(1.7), { fontFamily: F.bold }]}>Particulars</Text>
          <Text style={[cell(1.2, 'right'), { fontFamily: F.bold }]}>Debit</Text>
          <Text style={[cell(1.2, 'right'), { fontFamily: F.bold }]}>Credit</Text>
          <Text style={[cell(1.4, 'right'), { fontFamily: F.bold }]}>Balance</Text>
        </View>
        <View style={{ flexDirection: 'row', padding: 10, gap: 6, borderTopWidth: 1, borderTopColor: C.border }}>
          <Text style={cell(1.1)} />
          <Text style={[cell(1.7), { fontStyle: 'italic', color: C.muted }]}>Opening balance</Text>
          <Text style={cell(1.2, 'right')} /><Text style={cell(1.2, 'right')} />
          <Text style={cell(1.4, 'right')}>{dr(ledger.openingPaise)}</Text>
        </View>
        {ledger.entries.length === 0 && <Text style={{ fontFamily: F.reg, fontSize: 13, color: C.muted, padding: 14 }}>No bills or payments in this period.</Text>}
        {ledger.entries.map((e) => (
          <View key={e.key} style={{ flexDirection: 'row', padding: 10, gap: 6, borderTopWidth: 1, borderTopColor: C.border }}>
            <Text style={cell(1.1)}>{e.date}</Text>
            <Text style={cell(1.7)}>{e.particulars}</Text>
            <Text style={cell(1.2, 'right')}>{e.debitPaise ? formatRupees(e.debitPaise, true) : ''}</Text>
            <Text style={[cell(1.2, 'right'), { color: C.green }]}>{e.creditPaise ? formatRupees(e.creditPaise, true) : ''}</Text>
            <Text style={[cell(1.4, 'right'), { fontFamily: F.semi }]}>{dr(e.balancePaise)}</Text>
          </View>
        ))}
        <View style={{ flexDirection: 'row', padding: 10, gap: 6, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: '#FFFBF7' }}>
          <Text style={cell(1.1)} />
          <Text style={[cell(1.7), { fontFamily: F.bold }]}>Total</Text>
          <Text style={[cell(1.2, 'right'), { fontFamily: F.bold }]}>{formatRupees(ledger.totalDebitPaise, true)}</Text>
          <Text style={[cell(1.2, 'right'), { fontFamily: F.bold }]}>{formatRupees(ledger.totalCreditPaise, true)}</Text>
          <Text style={[cell(1.4, 'right'), { fontFamily: F.bold }]}>{dr(ledger.closingPaise)}</Text>
        </View>
      </Card>
      <Text style={{ fontFamily: F.reg, fontSize: 11, color: C.muted }}>Debit: bills you raised, or payments you made. Credit: payments you received, or bills from the party. Dr means the party owes you; Cr means you owe the party.</Text>
    </ScrollView>
  );
}
