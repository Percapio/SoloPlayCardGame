import { describe, expect, it } from 'vitest';
import { DrawMode, type CardId, type Column, type Move, type Position } from '../../src/core';
import {
  boardLayout,
  dropMove,
  placementAt,
  type BoardLayout,
  type DropCandidate,
  type Rect,
} from '../../src/ui/layout';

const WINDOWS = [
  [1024, 576],
  [1280, 585],
  [1366, 625],
  [1440, 810],
  [1920, 950],
  [2560, 1300],
  [3840, 2000],
] as const;

// Column `long` holds 6 face-down cards and a 13-card run; three cards are in the waste.
function longestColumnAt(long: number): Position {
  const run = Array.from({ length: 13 }, (_, at) => (at % 2 === 0 ? 12 - at : 13 + 12 - at));
  const others = Array.from({ length: 52 }, (_, card) => card).filter((card) => !run.includes(card));
  const columns: Column[] = Array.from({ length: 7 }, (_, column) =>
    column === long ? { faceDown: others.splice(0, 6), faceUp: run } : { faceDown: others.splice(0, 2), faceUp: others.splice(0, 1) },
  );
  return { columns, waste: others.splice(0, 3), stock: others, foundations: [0, 0, 0, 0], score: 0 };
}

function layoutOf(width: number, height: number, position: Position, drawMode: DrawMode = DrawMode.Three): BoardLayout {
  const placed = boardLayout({ width, height }, position, drawMode);
  if (!placed.ok) throw new Error(placed.refusal);
  return placed.value;
}

function around(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  return {
    x,
    y,
    width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x,
    height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y,
  };
}

const overlaps = (one: Rect, other: Rect): boolean =>
  one.x < other.x + other.width - 1e-6 &&
  other.x < one.x + one.width - 1e-6 &&
  one.y < other.y + other.height - 1e-6 &&
  other.y < one.y + one.height - 1e-6;

describe('T9 board layout', () => {
  describe.each(WINDOWS)('at %i×%i', (width, height) => {
    it.each([0, 1, 2, 3, 4, 5, 6])('fits the longest column in place %i', (long) => {
      const position = longestColumnAt(long);
      const layout = layoutOf(width, height, position);
      expect(new Set(layout.cards.map((placement) => placement.card)).size).toBe(52);
      for (const { rect } of layout.cards) {
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width);
        expect(rect.y + rect.height).toBeLessThanOrEqual(height);
      }
      const rectsOf = (cards: readonly CardId[]): Rect[] =>
        layout.cards.filter((placement) => cards.includes(placement.card)).map((placement) => placement.rect);
      const piles = [
        layout.stock,
        around([layout.waste, ...rectsOf(position.waste)]),
        layout.stats,
        ...layout.foundations,
        ...position.columns.map((column) => around(rectsOf([...column.faceDown, ...column.faceUp]))),
      ];
      piles.forEach((pile, at) => {
        for (const other of piles.slice(at + 1)) expect(overlaps(pile, other)).toBe(false);
      });
    });
  });

  it('follows the proportions in §7.2', () => {
    const layout = layoutOf(1024, 576, longestColumnAt(0));
    expect(layout.cardHeight).toBeCloseTo(125.75, 1);
    expect(layout.stats.y / layout.cardHeight).toBeCloseTo(2.79, 2);
    expect((layout.stats.y + layout.stats.height) / layout.cardHeight).toBeCloseTo(4.41, 2);
    const waste = layout.cards.filter((placement) => longestColumnAt(0).waste.includes(placement.card));
    expect(waste.map(({ rect }) => (rect.y - layout.waste.y) / layout.cardHeight)).toEqual(
      [0, 0.21, 0.42].map((steps) => expect.closeTo(steps, 6)),
    );
    expect(layout.cards.map((placement) => placement.depth)).toEqual(Array.from({ length: 52 }, (_, at) => at));
  });

  it('shows only the last waste card in draw one', () => {
    const position = longestColumnAt(0);
    const layout = layoutOf(1024, 576, position, DrawMode.One);
    for (const card of position.waste) {
      expect(layout.cards.find((placement) => placement.card === card)?.rect).toEqual(layout.waste);
    }
  });

  it('refuses a window that is too small', () => {
    expect(boardLayout({ width: 680, height: 384 }, longestColumnAt(0), DrawMode.One)).toEqual({
      ok: false,
      refusal: 'window-too-small',
    });
    expect(boardLayout({ width: 684, height: 385 }, longestColumnAt(0), DrawMode.One).ok).toBe(true);
  });

  it('finds the card on top at a point', () => {
    const position = longestColumnAt(2);
    const layout = layoutOf(1440, 810, position);
    const [first, second] = position.columns[2]!.faceUp;
    const at = layout.cards.find((placement) => placement.card === second)!.rect;
    expect(placementAt(layout, at.x + 5, at.y + 2)?.card).toBe(second);
    expect(placementAt(layout, at.x + 5, at.y - 2)?.card).toBe(first);
    expect(placementAt(layout, at.x - 2, at.y)).toBeUndefined();
  });
});

describe('T10 dropping', () => {
  const card: Rect = { x: 100, y: 0, width: 100, height: 100 };
  const nowhere: Rect = { x: 900, y: 900, width: 1, height: 1 };
  const onto = (column: number, x: number, width = 100): DropCandidate => ({
    move: { kind: 'waste-to-column', column },
    zone: { x, y: 0, width, height: 100 },
  });
  const columnOf = (move: Move | undefined): number | undefined =>
    move?.kind === 'waste-to-column' ? move.column : undefined;

  it('picks the candidate that covers most', () => {
    expect(columnOf(dropMove(card, nowhere, [onto(1, 40), onto(2, 140)]))).toBe(2);
    expect(columnOf(dropMove(card, nowhere, [onto(1, 60), onto(2, 160)]))).toBe(1);
  });

  it('gives none when the origin covers as much or more', () => {
    const origin = onto(0, 60).zone;
    expect(dropMove(card, origin, [onto(2, 160)])).toBeUndefined();
    expect(dropMove(card, onto(0, 50).zone, [onto(2, 150)])).toBeUndefined();
  });

  it('gives none under a quarter of the card, and accepts exactly a quarter', () => {
    expect(dropMove(card, nowhere, [onto(1, 176)])).toBeUndefined();
    expect(columnOf(dropMove(card, nowhere, [onto(1, 175)]))).toBe(1);
    expect(dropMove(card, nowhere, [])).toBeUndefined();
  });

  it('gives a tie to the earlier candidate', () => {
    expect(columnOf(dropMove(card, nowhere, [onto(4, 50), onto(5, 150)]))).toBe(4);
    expect(columnOf(dropMove(card, nowhere, [onto(5, 150), onto(4, 50)]))).toBe(5);
  });
});
