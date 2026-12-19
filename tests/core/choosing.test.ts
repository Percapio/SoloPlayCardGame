import { describe, expect, it } from 'vitest';
import {
  DrawMode,
  legalMovesFrom,
  oneTapMove,
  play,
  sourceOf,
  type Column,
  type Game,
  type Move,
  type Position,
} from '../../src/core';
import { gameAfter, golden } from '../golden';

const [SPADES, HEARTS, DIAMONDS, CLUBS] = [0, 13, 26, 39] as const;
const [ACE, TWO, FIVE, SIX, QUEEN, KING] = [0, 1, 4, 5, 11, 12] as const;
const up = (...faceUp: number[]): Column => ({ faceDown: [], faceUp });
const over = (faceDown: number[], ...faceUp: number[]): Column => ({ faceDown, faceUp });
const EMPTY = up();

function positionOf(columns: readonly Column[], rest: Partial<Position> = {}): Position {
  const filled = [...columns, ...Array.from({ length: 7 - columns.length }, () => EMPTY)];
  return { columns: filled, stock: [], waste: [], foundations: [0, 0, 0, 0], score: 0, ...rest };
}

function tap(position: Position, card: number): Move | undefined {
  const source = sourceOf(position, card);
  if (source === undefined) throw new Error(`card ${card} has no source`);
  return oneTapMove(position, source);
}

describe('T6 choosing moves', () => {
  const placed = positionOf([over([HEARTS + FIVE], CLUBS + SIX, DIAMONDS + FIVE)], {
    stock: [CLUBS + ACE],
    waste: [SPADES + QUEEN, SPADES + FIVE],
    foundations: [2, 0, 0, 0],
  });

  it('finds the source of a card in every place', () => {
    expect(sourceOf(placed, SPADES + FIVE)).toEqual({ kind: 'waste-top' });
    expect(sourceOf(placed, DIAMONDS + FIVE)).toEqual({ kind: 'column-run', column: 0, count: 1 });
    expect(sourceOf(placed, CLUBS + SIX)).toEqual({ kind: 'column-run', column: 0, count: 2 });
    expect(sourceOf(placed, SPADES + TWO)).toEqual({ kind: 'foundation-top', suit: 0 });
  });

  it('finds no source for a covered, face-down or undealt card', () => {
    for (const card of [SPADES + QUEEN, HEARTS + FIVE, CLUBS + ACE, SPADES + ACE, 52, -1]) {
      expect(sourceOf(placed, card)).toBeUndefined();
    }
  });

  it('lists exactly the moves that play accepts, foundation first and columns from the left', () => {
    const everyMove: Move[] = [0, 1, 2, 3, 4, 5, 6].flatMap((column): Move[] => [
      { kind: 'waste-to-column', column },
      { kind: 'column-to-foundation', column },
      ...([0, 1, 2, 3] as const).map((suit): Move => ({ kind: 'foundation-to-column', suit, column })),
      ...[0, 1, 2, 3, 4, 5, 6].flatMap((to) =>
        Array.from({ length: 13 }, (_, at): Move => ({ kind: 'column-to-column', from: column, to, count: at + 1 })),
      ),
    ]);
    everyMove.push({ kind: 'waste-to-foundation' });
    const asText = (moves: readonly Move[]): string[] => moves.map((move) => JSON.stringify(move, Object.keys(move).sort())).sort();
    for (const record of golden.games) {
      for (let count = 0; count < record.moves.length; count += 7) {
        const game: Game = gameAfter(record, count);
        const offered = Array.from({ length: 52 }, (_, card) => sourceOf(game.position, card)).flatMap((source) => {
          const moves = source === undefined ? [] : legalMovesFrom(game.position, source);
          const columns = moves.flatMap((move) => ('to' in move ? [move.to] : 'column' in move && !move.kind.endsWith('foundation') ? [move.column] : []));
          expect(columns).toEqual([...columns].sort((a, b) => a - b));
          expect(moves.slice(1).some((move) => move.kind.endsWith('to-foundation'))).toBe(false);
          return moves;
        });
        expect(asText(offered)).toEqual(asText(everyMove.filter((move) => play(game, move).ok)));
      }
    }
  });

  it('taps to the foundation before any column', () => {
    const position = positionOf([up(SPADES + TWO), up(HEARTS + TWO + 1)], { foundations: [1, 0, 0, 0] });
    expect(tap(position, SPADES + TWO)).toEqual({ kind: 'column-to-foundation', column: 0 });
  });

  it('taps to the column with the fewest face-down cards, then the leftmost', () => {
    const columns = [up(SPADES + FIVE), over([1, 2], HEARTS + SIX), over([3], DIAMONDS + SIX)];
    expect(tap(positionOf(columns), SPADES + FIVE)).toEqual({ kind: 'column-to-column', from: 0, to: 2, count: 1 });
    const even = [up(SPADES + FIVE), over([1], HEARTS + SIX), over([3], DIAMONDS + SIX)];
    expect(tap(positionOf(even), SPADES + FIVE)).toEqual({ kind: 'column-to-column', from: 0, to: 1, count: 1 });
    const fromWaste = positionOf(even.slice(1), { waste: [SPADES + FIVE] });
    expect(tap(fromWaste, SPADES + FIVE)).toEqual({ kind: 'waste-to-column', column: 0 });
  });

  it('never taps a foundation card away', () => {
    const position = positionOf([up(HEARTS + TWO + 1)], { foundations: [2, 0, 0, 0] });
    expect(legalMovesFrom(position, { kind: 'foundation-top', suit: 0 })).toHaveLength(1);
    expect(tap(position, SPADES + TWO)).toBeUndefined();
  });

  it('moves a King to an empty column only when that uncovers something', () => {
    expect(tap(positionOf([up(HEARTS + KING)]), HEARTS + KING)).toBeUndefined();
    expect(tap(positionOf([up(HEARTS + KING, SPADES + QUEEN)]), HEARTS + KING)).toBeUndefined();
    const covering = positionOf([over([1], HEARTS + KING, SPADES + QUEEN)]);
    expect(tap(covering, HEARTS + KING)).toEqual({ kind: 'column-to-column', from: 0, to: 1, count: 2 });
    const last = positionOf([up(HEARTS + KING)], { foundations: [0, 12, 0, 0] });
    expect(tap(last, HEARTS + KING)).toEqual({ kind: 'column-to-foundation', column: 0 });
    expect(tap(positionOf([], { waste: [HEARTS + KING] }), HEARTS + KING)).toEqual({ kind: 'waste-to-column', column: 0 });
  });

  it('gives none when nothing is legal', () => {
    expect(tap(positionOf([up(SPADES + FIVE), up(CLUBS + SIX)]), SPADES + FIVE)).toBeUndefined();
  });

  it('turns one or three cards and recycles them in order', () => {
    const stock = [1, 2, 3, 4, 5].reverse();
    const start: Game = { dealNumber: 1, drawMode: DrawMode.Three, moves: [], movesMade: 0, position: positionOf([], { stock }) };
    const turn = (game: Game): Game => {
      const played = play(game, { kind: 'turn-stock' });
      if (!played.ok) throw new Error(played.refusal);
      return played.value;
    };
    const once = turn(start);
    expect(once.position.waste).toEqual([1, 2, 3]);
    const twice = turn(once);
    expect([twice.position.waste, twice.position.stock]).toEqual([[1, 2, 3, 4, 5], []]);
    expect(turn(twice).position).toEqual({ ...start.position });
    expect(turn({ ...start, drawMode: DrawMode.One }).position.waste).toEqual([1]);
  });
});
