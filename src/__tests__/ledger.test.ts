import { balanceWords, buildLedger, isIsoDate, rangeFor } from '../lib/ledger';

const src = {
  invoices: [
    { id: 1, no: 'INV-1001', kind: 'sale', date: '2026-11-20', total_paise: 1318000 },
    { id: 2, no: 'INV-1002', kind: 'sale', date: '2026-12-01', total_paise: 500000 },
    { id: 3, no: 'INV-1003', kind: 'sale', date: '2026-12-07', total_paise: 250050 },
  ],
  payments: [
    { id: 1, invoice_id: 1, amount_paise: 800000, date: '2026-11-25', direction: 'in' },
    { id: 2, invoice_id: null, amount_paise: 100000, date: '2026-12-07', direction: 'in' },
  ],
};

describe('party ledger', () => {
  it('runs invoices as debit, payments received as credit, with a running balance', () => {
    const l = buildLedger(src);
    expect(l.entries.map((e) => e.particulars)).toEqual(['Sale bill INV-1001', 'Payment received', 'Sale bill INV-1002', 'Sale bill INV-1003', 'Payment received']);
    expect(l.entries.map((e) => e.balancePaise)).toEqual([1318000, 518000, 1018000, 1268050, 1168050]);
    expect(l.totalDebitPaise).toBe(2068050);
    expect(l.totalCreditPaise).toBe(900000);
    expect(l.closingPaise).toBe(1168050);
    expect(l.openingPaise).toBe(0);
  });
  it('closing balance equals total billed minus total received', () => {
    const l = buildLedger(src);
    expect(l.closingPaise).toBe(src.invoices.reduce((a, b) => a + b.total_paise, 0) - src.payments.reduce((a, b) => a + b.amount_paise, 0));
  });
  it('date filter carries earlier entries into the opening balance', () => {
    const l = buildLedger(src, '2026-12-01', '2026-12-31');
    expect(l.openingPaise).toBe(518000);
    expect(l.entries).toHaveLength(3);
    expect(l.entries[0].balancePaise).toBe(1018000);
    expect(l.closingPaise).toBe(1168050);
    expect(l.openingPaise + l.totalDebitPaise - l.totalCreditPaise).toBe(l.closingPaise);
  });
  it('an end date leaves out later entries', () => {
    const l = buildLedger(src, '', '2026-11-30');
    expect(l.entries).toHaveLength(2);
    expect(l.closingPaise).toBe(518000);
  });
  it('shows a bill before a payment made the same day', () => {
    const l = buildLedger({ invoices: [{ id: 9, no: 'INV-1009', kind: 'sale', date: '2026-12-07', total_paise: 1000 }], payments: [{ id: 9, invoice_id: null, amount_paise: 1000, date: '2026-12-07', direction: 'in' }] });
    expect(l.entries.map((e) => e.type)).toEqual(['invoice', 'payment']);
    expect(l.closingPaise).toBe(0);
  });
  it('supplier: purchase bills are credit, payments made are debit, balance is negative when you owe', () => {
    const l = buildLedger({
      invoices: [{ id: 1, no: 'PUR-1001', kind: 'purchase', date: '2026-12-01', total_paise: 90000 }],
      payments: [{ id: 1, invoice_id: null, amount_paise: 30000, date: '2026-12-02', direction: 'out' }],
    });
    expect(l.entries.map((e) => e.balancePaise)).toEqual([-90000, -60000]);
    expect(balanceWords(l.closingPaise)).toEqual({ label: 'To pay', abs: 60000 });
  });
  it('overpayment turns the balance into a credit', () => {
    const l = buildLedger({ invoices: [{ id: 1, no: 'INV-1', kind: 'sale', date: '2026-12-01', total_paise: 1000 }], payments: [{ id: 1, invoice_id: null, amount_paise: 1500, date: '2026-12-02', direction: 'in' }] });
    expect(l.closingPaise).toBe(-500);
  });
  it('empty ledger is settled', () => {
    const l = buildLedger({ invoices: [], payments: [] });
    expect(l.closingPaise).toBe(0);
    expect(balanceWords(0).label).toBe('Settled');
  });
});

describe('ledger date ranges', () => {
  const now = new Date(2026, 11, 7); // 7 Dec 2026
  it('quick ranges', () => {
    expect(rangeFor('all', now)).toEqual({ from: '', to: '' });
    expect(rangeFor('month', now)).toEqual({ from: '2026-12-01', to: '2026-12-07' });
    expect(rangeFor('30d', now)).toEqual({ from: '2026-11-08', to: '2026-12-07' });
    expect(rangeFor('fy', now)).toEqual({ from: '2026-04-01', to: '2026-12-07' });
    expect(rangeFor('fy', new Date(2027, 1, 10)).from).toBe('2026-04-01');
  });
  it('validates ISO dates', () => {
    expect(isIsoDate('2026-12-07')).toBe(true);
    expect(isIsoDate('07-12-2026')).toBe(false);
    expect(isIsoDate('2026-13-45')).toBe(false);
  });
});
