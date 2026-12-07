import { invoiceHtml, ledgerHtml, placeOfSupplyText } from '../lib/invoiceHtml';
import { buildLedger } from '../lib/ledger';

const base = {
  biz: 'Sharma hosiery', gstin: '09AAGPK4470N1Z8', theme: 'classic',
  lines: [
    { name: '1742', hsn: '6107', qty: 12, rate_paise: 43800, gst_percent: 5 },
    { name: '2072', hsn: '6107', qty: 12, rate_paise: 60800, gst_percent: 5 },
  ],
  party: { name: 'A M Enterprises', gstin: '07AAAPA1234A1Z5', phone: '9868211610', address: '12 Karol Bagh\nNew Delhi 110005', state_code: '07' },
};
const cgstInv = { no: 'INV-1001', date: '2026-12-07', subtotal_paise: 1255200, cgst_paise: 31380, sgst_paise: 31380, igst_paise: 0, round_off_paise: 40, total_paise: 1318000 };
const igstInv = { ...cgstInv, cgst_paise: 0, sgst_paise: 0, igst_paise: 62760, place_of_supply: '07' };

describe('invoice html', () => {
  it('IGST invoice shows IGST only, HSN column, bill-to address, party GSTIN and place of supply', () => {
    const h = invoiceHtml({ ...base, inv: igstInv });
    expect(h).toContain('TAX INVOICE');
    expect(h).toContain('IGST ₹627.60');
    expect(h).not.toContain('CGST');
    expect(h).not.toContain('SGST');
    expect(h).toContain('<th>HSN</th>');
    expect(h).toContain('6107');
    expect(h).toContain('Place of supply: 07 - Delhi');
    expect(h).toContain('12 Karol Bagh<br/>New Delhi 110005');
    expect(h).toContain('GSTIN: 07AAAPA1234A1Z5');
    expect(h).toContain('Phone: 9868211610');
    expect(h).toContain('Round off ₹0.40');
    expect(h).toContain('Total ₹13,180');
  });
  it('CGST+SGST invoice shows both halves and no IGST', () => {
    const h = invoiceHtml({ ...base, inv: { ...cgstInv, place_of_supply: '09' }, party: { ...base.party, state_code: '09' } });
    expect(h).toContain('CGST ₹313.80');
    expect(h).toContain('SGST ₹313.80');
    expect(h).not.toContain('IGST');
    expect(h).toContain('Place of supply: 09 - Uttar Pradesh');
  });
  it('older bills with no saved place of supply or party address still print', () => {
    const h = invoiceHtml({ ...base, inv: cgstInv, party: { name: 'A M Enterprises', gstin: '', phone: '9868211610' }, lines: [{ name: 'x', hsn: '', qty: 1, rate_paise: 100, gst_percent: 5 }] });
    expect(h).toContain('A M Enterprises');
    expect(h).not.toContain('Place of supply');
    expect(h).not.toContain('undefined');
    expect(placeOfSupplyText({}, {})).toBe('');
  });
  it('escapes user text', () => {
    const h = invoiceHtml({ ...base, inv: cgstInv, party: { ...base.party, name: '<b>x</b>', address: 'a & b' } });
    expect(h).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(h).toContain('a &amp; b');
  });
  it('bill of supply when there is no GST', () => {
    const h = invoiceHtml({ ...base, inv: { ...cgstInv, cgst_paise: 0, sgst_paise: 0 } });
    expect(h).toContain('BILL OF SUPPLY');
  });
});

describe('ledger html', () => {
  it('lists debit, credit, running balance, opening and closing', () => {
    const ledger = buildLedger({
      invoices: [{ id: 1, no: 'INV-1001', kind: 'sale', date: '2026-12-07', total_paise: 1318000 }],
      payments: [{ id: 1, invoice_id: null, amount_paise: 318000, date: '2026-12-07', direction: 'in' }],
    });
    const h = ledgerHtml({ biz: 'Sharma hosiery', theme: 'classic', party: base.party, ledger, from: '', to: '' });
    expect(h).toContain('PARTY LEDGER');
    expect(h).toContain('Sale bill INV-1001');
    expect(h).toContain('₹13,180.00');
    expect(h).toContain('₹3,180.00');
    expect(h).toContain('₹10,000.00 Dr');
    expect(h).toContain('Closing balance ₹10,000.00 Dr (party owes you)');
    expect(h).toContain('All dates');
  });
});
