import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, Card, Btn, useLive, daysBetween } from '../ui';
import { getSetting, listDues, listPartyBalances, today } from '../db';
import { formatRupees } from '../lib/format';
import { balanceWords } from '../lib/ledger';

export default function PartiesScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'sale' | 'purchase'>('sale');
  const dues = useLive(() => listDues(tab), [] as Awaited<ReturnType<typeof listDues>>);
  const everyone = useLive(listPartyBalances, [] as Awaited<ReturnType<typeof listPartyBalances>>);
  const biz = useLive(() => getSetting('business_name'), '');
  const [qi, setQi] = useState(0);
  const total = dues.reduce((a, b) => a + b.duePaise, 0);
  const remind = (p: { name: string; phone: string }, due: number) => {
    const ph = (p.phone || '').replace(/\D/g, '');
    const msg = `Hello ${p.name}, a gentle reminder: ${formatRupees(due)} is pending with ${biz || 'us'}. Thank you.`;
    Linking.openURL(`https://wa.me/${ph ? (ph.length === 10 ? '91' + ph : ph) : ''}?text=${encodeURIComponent(msg)}`);
  };
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: 120, gap: 14 }}>
      <Text style={{ fontFamily: F.bold, fontSize: 22, color: C.ink }}>Parties</Text>
      <View style={{ flexDirection: 'row', backgroundColor: '#FBE9D8', borderRadius: 12, padding: 3 }}>
        {(['sale', 'purchase'] as const).map((k) => (
          <Pressable key={k} accessibilityRole="button" onPress={() => setTab(k)} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: tab === k ? '#fff' : 'transparent' }}>
            <Text style={{ fontFamily: F.semi, fontSize: 13, color: tab === k ? C.ink : C.muted }}>{k === 'sale' ? 'To receive' : 'To pay'}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ fontFamily: F.num, fontSize: 26, color: tab === 'sale' ? C.green : C.due }}>{formatRupees(total)}</Text>
      {dues.length === 0 && <Text style={{ fontFamily: F.reg, fontSize: 13, color: C.muted }}>{tab === 'sale' ? 'No pending payments from customers.' : 'You owe nothing to suppliers.'}</Text>}
      {dues.map((d) => {
        const days = daysBetween(d.oldestDueDate, today());
        return (
          <Card key={d.party.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Open ledger of ${d.party.name}`} onPress={() => navigation.navigate('Ledger', { partyId: d.party.id })} style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.ink }}>{d.party.name}</Text>
              <Text style={{ fontFamily: F.reg, fontSize: 12, color: days > 0 ? C.due : C.muted }}>{days > 0 ? `${days} days overdue` : 'Not due yet'} · Ledger</Text>
            </Pressable>
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{formatRupees(d.duePaise)}</Text>
            {tab === 'sale' && (
              <Pressable accessibilityRole="button" accessibilityLabel={`Remind ${d.party.name} on WhatsApp`} onPress={() => remind(d.party, d.duePaise)} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 10, backgroundColor: C.greenSoft }}>
                <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.green }}>Remind</Text>
              </Pressable>
            )}
          </Card>
        );
      })}
      {tab === 'sale' && dues.length > 1 && (
        <Btn label={qi < dues.length ? `Remind ${dues[qi].party.name} (${qi + 1} of ${dues.length})` : 'All reminders sent. Start again'}
          onPress={() => { if (qi >= dues.length) { setQi(0); return; } remind(dues[qi].party, dues[qi].duePaise); setQi(qi + 1); }} />
      )}
      <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink, marginTop: 6 }}>All parties and ledgers</Text>
      {everyone.length === 0 && <Text style={{ fontFamily: F.reg, fontSize: 13, color: C.muted }}>No parties yet. Add one below.</Text>}
      {everyone.map(({ party: p, balancePaise }) => {
        const w = balanceWords(balancePaise);
        return (
          <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Open ledger of ${p.name}`} onPress={() => navigation.navigate('Ledger', { partyId: p.id })}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.ink }}>{p.name}</Text>
                <Text style={{ fontFamily: F.reg, fontSize: 12, color: C.muted }}>{p.kind === 'supplier' ? 'Supplier' : 'Customer'}{p.phone ? ` · ${p.phone}` : ''} · Party ledger</Text>
              </View>
              <Text style={{ fontFamily: F.bold, fontSize: 14, color: w.label === 'To pay' ? C.due : w.label === 'To receive' ? C.green : C.muted }}>{w.label === 'Settled' ? 'Settled' : `${formatRupees(w.abs)} ${w.label === 'To pay' ? 'to pay' : 'to get'}`}</Text>
            </Card>
          </Pressable>
        );
      })}
      <Btn kind="ghost" label="Add party" onPress={() => navigation.navigate('AddParty')} />
      <Btn kind="ghost" label={tab === 'sale' ? 'Record payment received' : 'Record payment made'} onPress={() => navigation.navigate('PaymentIn', { direction: tab === 'sale' ? 'in' : 'out' })} />
    </ScrollView>
  );
}
