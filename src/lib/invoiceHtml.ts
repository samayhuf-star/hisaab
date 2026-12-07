import { formatRupees } from './format';
import { stateLabel } from './states';
import { LedgerEntry, Ledger, balanceWords } from './ledger';

export const esc = (s: string) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

const THEMES = {
  warm: { a: '#C2410C', bg: '#FFF6EE', f: 'Georgia,serif' },
  mono: { a: '#111111', bg: '#FFFFFF', f: 'Courier New,monospace' },
  classic: { a: '#0F3D5E', bg: '#FFFFFF', f: 'Helvetica,Arial,sans-serif' },
};
const theme = (t: string) => (t === 'warm' ? THEMES.warm : t === 'mono' ? THEMES.mono : THEMES.classic);

export type InvoiceHtmlInput = {
  biz: string;
  gstin: string;
  theme: string;
  inv: {
    no: string; date: string; subtotal_paise: number; cgst_paise: number; sgst_paise: number; igst_paise: number;
    round_off_paise: number; total_paise: number; place_of_supply?: string;
  };
  lines: { name: string; hsn: string; qty: number; rate_paise: number; gst_percent: number }[];
  party: { name: string; gstin: string; phone: string; email?: string; address?: string; state_code?: string };
};

/** Place of supply shown on the bill: the one saved with the bill, else the party's state (older bills). */
export function placeOfSupplyText(inv: { place_of_supply?: string }, party: { state_code?: string }): string {
  return stateLabel(inv.place_of_supply || party.state_code || '');
}

export function invoiceHtml(d: InvoiceHtmlInput): string {
  const { inv, party, lines } = d;
  const gstTotal = inv.cgst_paise + inv.sgst_paise + inv.igst_paise > 0;
  const T = theme(d.theme);
  const rows = lines.map((l) => `<tr><td>${esc(l.name)}</td><td>${esc(l.hsn || '')}</td><td style="text-align:right">${l.qty}</td><td style="text-align:right">${formatRupees(l.rate_paise, true)}</td><td style="text-align:right">${l.gst_percent}%</td><td style="text-align:right">${formatRupees(Math.round(l.qty * l.rate_paise), true)}</td></tr>`).join('');
  const pos = placeOfSupplyText(inv, party);
  const taxRows = inv.igst_paise > 0
    ? `IGST ${formatRupees(inv.igst_paise, true)}`
    : `CGST ${formatRupees(inv.cgst_paise, true)}<br/>SGST ${formatRupees(inv.sgst_paise, true)}`;
  const billTo = [
    `<b>${esc(party.name)}</b>`,
    party.address ? esc(party.address).replace(/\n/g, '<br/>') : '',
    party.state_code && stateLabel(party.state_code) ? `State: ${esc(stateLabel(party.state_code))}` : '',
    party.gstin ? `GSTIN: ${esc(party.gstin)}` : '',
    party.phone ? `Phone: ${esc(party.phone)}` : '',
    party.email ? `Email: ${esc(party.email)}` : '',
  ].filter(Boolean).join('<br/>');
  return `<html><body style="font-family:${T.f};padding:24px;background:${T.bg};color:#222"><h2 style="color:${T.a};border-bottom:3px solid ${T.a};padding-bottom:6px">${esc(d.biz || 'Invoice')}</h2><p><b>${gstTotal ? 'TAX INVOICE' : 'BILL OF SUPPLY'}</b></p><p>${d.gstin ? 'GSTIN ' + esc(d.gstin) : ''}</p>
      <p><b>${esc(inv.no)}</b> · ${esc(inv.date)}${pos ? `<br/>Place of supply: ${esc(pos)}` : ''}</p>
      <p><b>Bill to:</b><br/>${billTo}</p>
      <table width="100%" border="1" cellspacing="0" cellpadding="6"><tr><th>Item</th><th>HSN</th><th>Qty</th><th>Rate</th><th>GST</th><th>Amount</th></tr>${rows}</table>
      <p>Subtotal ${formatRupees(inv.subtotal_paise, true)}<br/>${taxRows}<br/>Round off ${formatRupees(inv.round_off_paise, true)}</p>
      <h3>Total ${formatRupees(inv.total_paise)}</h3></body></html>`;
}

export type LedgerHtmlInput = {
  biz: string;
  theme: string;
  party: { name: string; gstin: string; phone: string; address?: string; state_code?: string };
  ledger: Ledger;
  from: string;
  to: string;
};

const drCr = (paise: number) => {
  const w = balanceWords(paise);
  return w.abs === 0 ? '₹0' : `${formatRupees(w.abs, true)} ${paise > 0 ? 'Dr' : 'Cr'}`;
};

export function ledgerHtml(d: LedgerHtmlInput): string {
  const T = theme(d.theme);
  const { ledger, party } = d;
  const period = d.from || d.to ? `${d.from || 'start'} to ${d.to || 'today'}` : 'All dates';
  const row = (e: LedgerEntry) => `<tr><td>${esc(e.date)}</td><td>${esc(e.particulars)}</td><td style="text-align:right">${e.debitPaise ? formatRupees(e.debitPaise, true) : ''}</td><td style="text-align:right">${e.creditPaise ? formatRupees(e.creditPaise, true) : ''}</td><td style="text-align:right">${drCr(e.balancePaise)}</td></tr>`;
  const who = [
    `<b>${esc(party.name)}</b>`,
    party.address ? esc(party.address).replace(/\n/g, '<br/>') : '',
    party.state_code && stateLabel(party.state_code) ? `State: ${esc(stateLabel(party.state_code))}` : '',
    party.gstin ? `GSTIN: ${esc(party.gstin)}` : '',
    party.phone ? `Phone: ${esc(party.phone)}` : '',
  ].filter(Boolean).join('<br/>');
  const w = balanceWords(ledger.closingPaise);
  return `<html><body style="font-family:${T.f};padding:24px;background:${T.bg};color:#222"><h2 style="color:${T.a};border-bottom:3px solid ${T.a};padding-bottom:6px">${esc(d.biz || 'Party ledger')}</h2><p><b>PARTY LEDGER</b> · ${esc(period)}</p><p>${who}</p>
      <table width="100%" border="1" cellspacing="0" cellpadding="6"><tr><th>Date</th><th>Particulars</th><th>Debit</th><th>Credit</th><th>Balance</th></tr>
      <tr><td></td><td><i>Opening balance</i></td><td></td><td></td><td style="text-align:right">${drCr(ledger.openingPaise)}</td></tr>${ledger.entries.map(row).join('')}
      <tr><td></td><td><b>Total</b></td><td style="text-align:right"><b>${formatRupees(ledger.totalDebitPaise, true)}</b></td><td style="text-align:right"><b>${formatRupees(ledger.totalCreditPaise, true)}</b></td><td></td></tr></table>
      <h3>Closing balance ${w.abs === 0 ? '₹0 (settled)' : `${formatRupees(w.abs, true)} ${w.label === 'To receive' ? 'Dr (party owes you)' : 'Cr (you owe the party)'}`}</h3>
      <p style="font-size:11px;color:#666">Debit: bills you raised, or payments you made. Credit: payments you received, or bills from the party.</p></body></html>`;
}
