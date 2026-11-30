import { describe, expect, it } from 'vitest';
import { conversionError, priceUnit } from './gas';

describe('priceUnit', () => {
  it('uses kWh when a conversion factor is set', () => {
    expect(priceUnit('m³', 10.64)).toBe('kWh');
    expect(priceUnit('m³', null)).toBe('m³');
  });
});

describe('conversionError', () => {
  it('accepts both or neither', () => {
    expect(conversionError(null, null)).toBeNull();
    expect(conversionError(11.2, 0.9524)).toBeNull();
  });

  it('rejects only one value', () => {
    expect(conversionError(11.2, null)).toMatch(/gemeinsam/);
    expect(conversionError(null, 0.95)).toMatch(/gemeinsam/);
  });

  it('rejects implausible values like a misparsed dot decimal', () => {
    expect(conversionError(11.2, 9524)).toMatch(/Zustandszahl/);
    expect(conversionError(112, 0.95)).toMatch(/Brennwert/);
  });
});
