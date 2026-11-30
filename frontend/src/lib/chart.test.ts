import { describe, expect, it } from 'vitest';
import { chartColors, yearColors } from './chart';

describe('yearColors', () => {
  it('returns one color per year', () => {
    expect(yearColors(0)).toEqual([]);
    expect(yearColors(5)).toHaveLength(5);
  });

  it('ends with the accent color for the newest year', () => {
    expect(yearColors(1)).toEqual([chartColors.sandAccent]);
    expect(yearColors(4).at(-1)).toBe('rgb(184, 134, 11)');
  });

  it('starts with the light sand color for the oldest year', () => {
    expect(yearColors(3)[0]).toBe('rgb(232, 212, 168)');
  });
});
