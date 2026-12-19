import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dealPosition, shuffledDeck } from '../../src/core';
import { golden, GOLDEN_PATH } from '../golden';

const codeOf = (card: number): string => `${'A23456789TJQK'[card % 13]}${'SHDC'[Math.floor(card / 13)]}`;

describe('T1 shuffle and deal', () => {
  it('uses the golden file the plan names', () => {
    const digest = createHash('sha256').update(readFileSync(GOLDEN_PATH)).digest('hex');
    expect(digest).toBe('ac7733fe0e34919a20614a676ad51285cb7ef59315988300eca63d663e0560ae');
  });

  it.each(Object.entries(golden.deals))('gives golden deal %s', (dealNumber, cards) => {
    expect(shuffledDeck(Number(dealNumber)).map(codeOf).join(' ')).toBe(cards);
  });

  it('deals row by row and draws deck[28] first', () => {
    const deck = shuffledDeck(123_456_789);
    const position = dealPosition(123_456_789);
    expect(position.columns.map((column) => [column.faceDown.length, column.faceUp.length])).toEqual(
      [0, 1, 2, 3, 4, 5, 6].map((faceDown) => [faceDown, 1]),
    );
    expect(position.columns[0]!.faceUp).toEqual([deck[0]]);
    expect(position.columns[1]).toEqual({ faceDown: [deck[1]], faceUp: [deck[7]] });
    expect(position.columns[6]!.faceDown).toEqual([6, 12, 17, 21, 24, 26].map((at) => deck[at]));
    expect(position.columns[6]!.faceUp).toEqual([deck[27]]);
    expect(position.stock.at(-1)).toBe(deck[28]);
    expect(position.stock).toHaveLength(24);
    expect([position.waste, position.foundations, position.score]).toEqual([[], [0, 0, 0, 0], 0]);
  });
});
