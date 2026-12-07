import React from 'react';
import { Alert, Linking, ScrollView, Share, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { C, F, Btn, Card, Chip, useLive } from '../ui';
import { getInvoice, getSetting, recordPayment } from '../db';
import { buildUpiLink, formatRupees } from '../lib/format';
import { invoiceHtml } from '../lib/invoiceHtml';

export default function ShareScreen({ route, navigation }: any) {
  const id = route.params.id as number;
  const data = useLive(() => getInvoice(id), null as Awaited<ReturnType<typeof getInvoice>>);
  const biz = useLive(() => getSetting('business_name'), '');
  const gstin = useLive(() => getSetting('gstin'), '');
  const upi = useLive(() => getSetting('upi_id'), '');
  const theme = useLive(() => getSetting('invoice_theme', 'classic'), 'classic');
  if (!data) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  const { inv, lines, party } = data;
  const due = inv.total_paise - inv.paid_paise;
  const gstTotal = inv.cgst_paise + inv.sgst_paise + inv.igst_paise > 0;
  const link = upi ? buildUpiLink(upi, biz || 'Shop', due, inv.no) : '';
  const msg = `Hello ${party.name}, bill ${inv.no} from ${biz || 'us'}: ${formatRupees(inv.total_paise)}${due > 0 ? `. Amount due ${formatRupees(due)}.` : '. Paid, thank you.'}${link ? ` Pay by UPI: ${link}` : ''}`;

  async function whatsapp() {
    const phone = (party.phone || '').replace(/\D/g, '');
    const url = `https://wa.me/${phone ? (phone.length === 10 ? '91' + phone : phone) : ''}?text=${encodeURIComponent(msg)}`;
    try { await Linking.openURL(url); } catch { await Share.share({ message: msg }); }
  }
  async function email() {
    const to = (party.email || '').trim();
    const subject = `${gstTotal ? 'Tax invoice' : 'Bill of supply'} ${inv.no} from ${biz || 'us'}`;
    const body = `${msg}\n\nBill: ${inv.no}\nDate: ${inv.date}\nAmount: ${formatRupees(inv.total_paise)}\n\nThank you,\n${biz || ''}`;
    const url = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try { await Linking.openURL(url); } catch { Alert.alert('No email app', 'Set up the Mail app on your phone, then try again.'); }
  }
  async function pdf() {
    const html = invoiceHtml({ biz, gstin, theme, inv, lines, party });
    try {
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: inv.no });
    } catch (e: any) { Alert.alert('Could not create PDF', String(e?.message || e)); }
  }
  async function markPaid() {
    await recordPayment({ partyId: party.id, amountPaise: due, invoiceId: inv.id });
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Card style={{ alignItems: 'center', gap: 6 }}>
        <Text style={{ fontFamily: F.reg, color: C.muted, fontSize: 13 }}>{inv.no} · {party.name}</Text>
        <Text style={{ fontFamily: F.num, fontSize: 34, color: C.ink }}>{formatRupees(inv.total_paise)}</Text>
        <Chip text={due > 0 ? `Due ${formatRupees(due)}` : 'Paid'} tone={due > 0 ? 'due' : 'green'} />
      </Card>
      {due > 0 && link ? (
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <QRCode value={link} size={170} />
          <Text style={{ fontFamily: F.reg, fontSize: 12, color: C.muted, textAlign: 'center' }}>Scan with any UPI app to pay {formatRupees(due)} to {upi}</Text>
        </Card>
      ) : due > 0 ? (
        <Card><Text style={{ fontFamily: F.reg, fontSize: 13, color: C.muted }}>Add your UPI ID in Settings to show a payment QR and pay link on bills.</Text></Card>
      ) : null}
      <Btn label="Send on WhatsApp" onPress={whatsapp} />
      {!!link && due > 0 && <Btn kind="ghost" label="Share pay link" onPress={() => Share.share({ message: link })} />}
      <Btn kind="ghost" label={party.email ? `Send by email (${party.email})` : 'Send by email'} onPress={email} />
      <Btn kind="ghost" label="Download PDF" onPress={pdf} />
      {due > 0 && <Btn kind="ghost" label="Mark as paid" onPress={markPaid} />}
      <Btn kind="ghost" label="Done" onPress={() => navigation.navigate('Tabs')} />
    </ScrollView>
  );
}
