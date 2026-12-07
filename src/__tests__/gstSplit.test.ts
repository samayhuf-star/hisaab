import { computeTotals, decideInterState, isInterState } from '../lib/gst';
import { stateCodeFromGstin, stateLabel, stateName, INDIAN_STATES } from '../lib/states';

const sample = [
  { qty: 12, ratePaise: 43800, gstPercent: 5 }, // 1742 x12 @ 438
  { qty: 12, ratePaise: 60800, gstPercent: 5 }, // 2072 x12 @ 608
];

describe('GST split: same state (CGST + SGST)', () => {
  it('reproduces the Sharma hosiery invoice: 12,552 + 313.80 + 313.80, round off 0.40, total 13,180', () => {
    const t = computeTotals(sample, false);
    expect(t.subtotalPaise).toBe(1255200);
    expect(t.cgstPaise).toBe(31380);
    expect(t.sgstPaise).toBe(31380);
    expect(t.igstPaise).toBe(0);
    expect(t.roundOffPaise).toBe(40);
    expect(t.totalPaise).toBe(1318000);
  });
});

describe('GST split: other state (IGST)', () => {
  it('charges the full 5% as IGST, nothing as CGST/SGST, and the total is unchanged', () => {
    const intra = computeTotals(sample, false);
    const inter = computeTotals(sample, true);
    expect(inter.igstPaise).toBe(62760);
    expect(inter.cgstPaise).toBe(0);
    expect(inter.sgstPaise).toBe(0);
    expect(inter.igstPaise).toBe(intra.cgstPaise + intra.sgstPaise);
    expect(inter.roundOffPaise).toBe(40);
    expect(inter.totalPaise).toBe(1318000);
  });
  it('keeps subtotal + tax + round off = total, and total in whole rupees, over many odd amounts', () => {
    for (const inter of [false, true]) {
      for (let rate = 1; rate < 400; rate += 7) {
        for (const g of [0, 5, 12, 18, 28, 3, 0.25]) {
          const t = computeTotals([{ qty: 3, ratePaise: 1000 + rate * 13, gstPercent: g }, { qty: 1.5, ratePaise: 999 + rate, gstPercent: g }], inter);
          expect(t.subtotalPaise + t.cgstPaise + t.sgstPaise + t.igstPaise + t.roundOffPaise).toBe(t.totalPaise);
          expect(t.totalPaise % 100).toBe(0);
          expect(Math.abs(t.roundOffPaise)).toBeLessThanOrEqual(50);
          if (inter) expect(t.cgstPaise + t.sgstPaise).toBe(0); else expect(t.igstPaise).toBe(0);
          expect(Math.abs(t.cgstPaise - t.sgstPaise)).toBeLessThanOrEqual(1);
        }
      }
    }
  });
  it('splits an odd tax paise into CGST and SGST without losing any', () => {
    const t = computeTotals([{ qty: 1, ratePaise: 101, gstPercent: 5 }], false); // 5.05 paise -> 5
    expect(t.cgstPaise + t.sgstPaise).toBe(5);
    expect(computeTotals([{ qty: 1, ratePaise: 101, gstPercent: 5 }], true).igstPaise).toBe(5);
  });
  it('handles mixed rates on one bill', () => {
    const t = computeTotals([{ qty: 2, ratePaise: 10000, gstPercent: 5 }, { qty: 1, ratePaise: 50000, gstPercent: 18 }], true);
    expect(t.igstPaise).toBe(1000 + 9000);
  });
});

describe('place of supply decision', () => {
  it('auto: IGST only when both states are known and differ', () => {
    expect(decideInterState('09', '07', 'auto')).toBe(true);
    expect(decideInterState('09', '09', 'auto')).toBe(false);
    expect(decideInterState('09', '', 'auto')).toBe(false);
    expect(decideInterState('', '07', 'auto')).toBe(false);
    expect(decideInterState(' 09', '09 ', 'auto')).toBe(false);
  });
  it('manual override wins in both directions', () => {
    expect(decideInterState('09', '09', 'igst')).toBe(true);
    expect(decideInterState('09', '07', 'cgst_sgst')).toBe(false);
    expect(decideInterState('', '', 'igst')).toBe(true);
  });
  it('isInterState still works as before', () => {
    expect(isInterState('09', '27')).toBe(true);
    expect(isInterState('09', '09')).toBe(false);
  });
});

describe('states', () => {
  it('reads the state from the first two digits of a GSTIN', () => {
    expect(stateCodeFromGstin('09AAGPK4470N1Z8')).toBe('09');
    expect(stateName('09')).toBe('Uttar Pradesh');
    expect(stateLabel('07')).toBe('07 - Delhi');
    expect(stateCodeFromGstin('99AAGPK4470N1Z8')).toBe('');
    expect(stateCodeFromGstin('')).toBe('');
  });
  it('has unique codes', () => {
    expect(new Set(INDIAN_STATES.map((s) => s.code)).size).toBe(INDIAN_STATES.length);
  });
});
