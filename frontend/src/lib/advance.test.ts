import { describe, expect, it } from 'vitest';
import {
  balanceText,
  breakEvenDelta,
  formatMonthDe,
  formatYearMonth,
  toMonthInput,
} from './advance';

describe('balanceText', () => {
  it('shows a positive balance as credit', () => {
    expect(balanceText(120)).toBe('120,00 € Guthaben');
  });

  it('shows a negative balance as back payment without minus sign', () => {
    expect(balanceText(-45.5)).toBe('45,50 € Nachzahlung');
  });

  it('treats near-zero as balanced and null as unknown', () => {
    expect(balanceText(0.001)).toBe('0,00 € ausgeglichen');
    expect(balanceText(null)).toBe('-');
  });
});

describe('month formatting', () => {
  it('formats year/month', () => {
    expect(formatYearMonth({ year: 2026, month: 4 })).toBe('04/2026');
  });

  it('converts ISO dates for month inputs and labels', () => {
    expect(toMonthInput('2026-04-01')).toBe('2026-04');
    expect(formatMonthDe('2026-04-01')).toBe('April 2026');
  });
});

describe('breakEvenDelta', () => {
  it('compares the break-even advance with the current one', () => {
    expect(breakEvenDelta(92, 80)).toBe('12,00 € mehr als aktuell');
    expect(breakEvenDelta(70, 80)).toBe('10,00 € weniger als aktuell');
    expect(breakEvenDelta(80, 80)).toBe('entspricht dem aktuellen Abschlag');
    expect(breakEvenDelta(80, null)).toBeNull();
  });
});
