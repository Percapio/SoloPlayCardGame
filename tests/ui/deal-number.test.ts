import { describe, expect, it } from 'vitest';
import { parseDealNumber, randomDealNumber } from '../../src/ui/deal-number';

describe('T14 deal numbers', () => {
  it.each([
    ['1', 1],
    ['999999999', 999_999_999],
    [' 999 999 999 ', 999_999_999],
    ['007', 7],
    ['123'.padStart(32), 123],
  ])('reads %j', (typed, dealNumber) => {
    expect(parseDealNumber(typed)).toBe(dealNumber);
  });

  it.each([
    '', '   ', '0', '000', '1000000000', '1234567890', 'abc', '12a', '-5', '+5', '1.5', '1e3', '0x10', '1,000', '٣',
    '123'.padStart(33), '9'.repeat(1_000_000),
  ])('refuses %j', (typed) => {
    expect(parseDealNumber(typed)).toBeUndefined();
  });

  it('stays in range at both ends of its source', () => {
    expect(randomDealNumber(() => 0)).toBe(1);
    expect(randomDealNumber(() => 2 ** 53 - 1)).toBe(999_999_999);
  });

  it('uses the whole range', () => {
    const picked = Array.from({ length: 20_000 }, () => randomDealNumber());
    expect(picked.every((dealNumber) => Number.isInteger(dealNumber) && dealNumber >= 1 && dealNumber <= 999_999_999)).toBe(true);
    const tenths = new Set(picked.map((dealNumber) => Math.floor(dealNumber / 100_000_000)));
    expect(tenths.size).toBe(10);
    expect(new Set(picked).size).toBeGreaterThan(19_900);
  });
});
