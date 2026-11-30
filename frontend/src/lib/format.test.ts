import { describe, expect, it } from 'vitest';
import { deNumber, euro, formatDateDe, parseDeNumber } from './format';

describe('deNumber', () => {
  it('formats with German thousands separator and comma', () => {
    expect(deNumber(1234.56)).toBe('1.234,56');
  });

  it('formats zero with two decimals', () => {
    expect(deNumber(0)).toBe('0,00');
  });

  it('returns "-" for null', () => {
    expect(deNumber(null)).toBe('-');
  });

  it('returns "-" for undefined', () => {
    expect(deNumber(undefined)).toBe('-');
  });

  it('respects the decimals parameter', () => {
    expect(deNumber(1234.5678, 1)).toBe('1.234,6');
    expect(deNumber(1234, 0)).toBe('1.234');
  });

  it('formats negative numbers', () => {
    expect(deNumber(-12.5)).toBe('-12,50');
  });
});

describe('euro', () => {
  it('formats with € suffix', () => {
    expect(euro(123.45)).toBe('123,45 €');
  });

  it('formats large values', () => {
    expect(euro(1234.5)).toBe('1.234,50 €');
  });

  it('returns "-" for null', () => {
    expect(euro(null)).toBe('-');
  });

  it('returns "-" for undefined', () => {
    expect(euro(undefined)).toBe('-');
  });
});

describe('formatDateDe', () => {
  it('converts ISO date to German format', () => {
    expect(formatDateDe('2026-10-05')).toBe('05.10.2026');
  });

  it('returns "-" for null/empty', () => {
    expect(formatDateDe(null)).toBe('-');
    expect(formatDateDe('')).toBe('-');
  });

  it('returns input for malformed dates', () => {
    expect(formatDateDe('not-a-date-x')).toBe('not-a-date-x');
  });
});

describe('parseDeNumber', () => {
  it('parses German comma input', () => {
    expect(parseDeNumber('1.234,56')).toBe(1234.56);
    expect(parseDeNumber('12,5')).toBe(12.5);
  });

  it('parses plain dot input without thousands separator', () => {
    expect(parseDeNumber('12,345')).toBe(12.345);
  });

  it('returns null for invalid input', () => {
    expect(parseDeNumber('abc')).toBeNull();
    expect(parseDeNumber('')).toBeNull();
  });
});
