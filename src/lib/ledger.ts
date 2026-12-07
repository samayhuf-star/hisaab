// Party ledger maths. All money is integer paise.
// Debit = the party owes you more (a sale bill, or money you paid out to them).
// Credit = the party owes you less (money received, or a purchase bill from them).
// Balance = running debit - credit. Positive: party owes you. Negative: you owe the party.
export type LedgerSource = {
  invoices: { id: number; no: string; kind: string; date: string; total_paise: number }[];
  payments: { id: number; invoice_id: number | null; amount_paise: number; date: string; direction: string }[];
};
export type LedgerEntry = {
  key: string;
  date: string;
  type: 'invoice' | 'payment';
  ref: string;
  particulars: string;
  debitPaise: number;
  creditPaise: number;
  balancePaise: number;
};
export type Ledger = {
  openingPaise: number;
  entries: LedgerEntry[];
  totalDebitPaise: number;
  totalCreditPaise: number;
  closingPaise: number;
};

type Raw = Omit<LedgerEntry, 'balancePaise'> & { order: number };

export function buildLedger(src: LedgerSource, from?: string, to?: string): Ledger {
  const raw: Raw[] = [];
  for (const i of src.invoices) {
    const sale = i.kind !== 'purchase';
    raw.push({
      key: `i${i.id}`, date: i.date, type: 'invoice', ref: i.no, order: i.id * 2,
      particulars: sale ? `Sale bill ${i.no}` : `Purchase bill ${i.no}`,
      debitPaise: sale ? i.total_paise : 0, creditPaise: sale ? 0 : i.total_paise,
    });
  }
  for (const p of src.payments) {
    const received = p.direction !== 'out';
    raw.push({
      key: `p${p.id}`, date: p.date, type: 'payment', ref: '', order: p.id * 2 + 1,
      particulars: received ? 'Payment received' : 'Payment made',
      debitPaise: received ? 0 : p.amount_paise, creditPaise: received ? p.amount_paise : 0,
    });
  }
  // date first, bills before payments on the same day, then in the order they were entered
  raw.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.type === b.type ? a.order - b.order : a.type === 'invoice' ? -1 : 1)));
  let opening = 0;
  let bal = 0;
  const entries: LedgerEntry[] = [];
  let td = 0;
  let tc = 0;
  for (const r of raw) {
    if (from && r.date < from) { opening += r.debitPaise - r.creditPaise; bal = opening; continue; }
    if (to && r.date > to) continue;
    bal += r.debitPaise - r.creditPaise;
    td += r.debitPaise;
    tc += r.creditPaise;
    const { order: _o, ...rest } = r;
    entries.push({ ...rest, balancePaise: bal });
  }
  return { openingPaise: opening, entries, totalDebitPaise: td, totalCreditPaise: tc, closingPaise: opening + td - tc };
}

/** "₹1,200 Dr" style wording for a signed balance, from the business owner's side. */
export function balanceWords(paise: number): { label: 'To receive' | 'To pay' | 'Settled'; abs: number } {
  if (paise > 0) return { label: 'To receive', abs: paise };
  if (paise < 0) return { label: 'To pay', abs: -paise };
  return { label: 'Settled', abs: 0 };
}

export type RangeKey = 'all' | 'month' | '30d' | 'fy';
/** Date range for the quick filter chips. `now` is injected so it can be tested. */
export function rangeFor(key: RangeKey, now: Date): { from: string; to: string } {
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (key === 'all') return { from: '', to: '' };
  if (key === 'month') return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(now) };
  if (key === '30d') return { from: iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)), to: iso(now) };
  // Indian financial year: 1 April to 31 March
  const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return { from: `${y}-04-01`, to: iso(now) };
}

export const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
