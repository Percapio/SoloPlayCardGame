import { cardOf, isRed, KING, rankOf, suitOf, SUITS, type CardId, type Suit } from './cards';
import { COLUMN_COUNT, type Column, type Position } from './position';
import type { Optional } from './result';

export const DrawMode = { One: 1, Three: 3 } as const;
export type DrawMode = (typeof DrawMode)[keyof typeof DrawMode];

// 0..6, from the left.
export type ColumnIndex = number;

export type Move =
  | { readonly kind: 'turn-stock' }
  | { readonly kind: 'waste-to-foundation' }
  | { readonly kind: 'waste-to-column'; readonly column: ColumnIndex }
  | { readonly kind: 'column-to-foundation'; readonly column: ColumnIndex }
  | {
      readonly kind: 'column-to-column';
      readonly from: ColumnIndex;
      readonly to: ColumnIndex;
      readonly count: number;
    }
  | { readonly kind: 'foundation-to-column'; readonly suit: Suit; readonly column: ColumnIndex };

// Where a card can be picked up.
export type Source =
  | { readonly kind: 'waste-top' }
  | { readonly kind: 'column-run'; readonly column: ColumnIndex; readonly count: number }
  | { readonly kind: 'foundation-top'; readonly suit: Suit };

export const Points = {
  CardToFoundation: 10,
  WasteToColumn: 5,
  CardTurnedOver: 5,
  FoundationToColumn: -15,
} as const;

const COLUMN_INDEXES: readonly ColumnIndex[] = Array.from({ length: COLUMN_COUNT }, (_, column) => column);

function fitsFoundation(position: Position, card: CardId): boolean {
  return position.foundations[suitOf(card)] === rankOf(card);
}

function fitsColumn(column: Column, card: CardId): boolean {
  const onto = column.faceUp.at(-1);
  if (onto === undefined) return rankOf(card) === KING;
  return rankOf(onto) === rankOf(card) + 1 && isRed(onto) !== isRed(card);
}

// The column at an index, or none when the index isn't a whole number in range. A damaged save can put a
// fraction, NaN or text in any field, so the type alone isn't trusted.
function columnAt(position: Position, index: unknown): Optional<Column> {
  return Number.isInteger(index) ? position.columns[index as number] : undefined;
}

function foundationTop(position: Position, suit: unknown): Optional<CardId> {
  if (!Number.isInteger(suit)) return undefined;
  const built = position.foundations[suit as number];
  return built === undefined || built === 0 ? undefined : cardOf(suit as Suit, built - 1);
}

// post: true exactly for the moves in the plan's §6.2 table; never throws, whatever the fields hold
export function isLegal(position: Position, move: Move): boolean {
  switch (move.kind) {
    case 'turn-stock':
      return position.stock.length > 0 || position.waste.length > 0;
    case 'waste-to-foundation': {
      const card = position.waste.at(-1);
      return card !== undefined && fitsFoundation(position, card);
    }
    case 'waste-to-column': {
      const card = position.waste.at(-1);
      const to = columnAt(position, move.column);
      return card !== undefined && to !== undefined && fitsColumn(to, card);
    }
    case 'column-to-foundation': {
      const card = columnAt(position, move.column)?.faceUp.at(-1);
      return card !== undefined && fitsFoundation(position, card);
    }
    case 'column-to-column': {
      const from = columnAt(position, move.from);
      const to = columnAt(position, move.to);
      if (from === undefined || to === undefined || move.from === move.to) return false;
      if (!Number.isInteger(move.count) || move.count < 1) return false;
      const first = from.faceUp[from.faceUp.length - move.count];
      return first !== undefined && fitsColumn(to, first);
    }
    case 'foundation-to-column': {
      const card = foundationTop(position, move.suit);
      const to = columnAt(position, move.column);
      return card !== undefined && to !== undefined && fitsColumn(to, card);
    }
    default:
      return false;
  }
}

function withColumn(position: Position, index: ColumnIndex, replacement: Column): readonly Column[] {
  return position.columns.map((column, at) => (at === index ? replacement : column));
}

function withBuilt(position: Position, suit: Suit, change: 1 | -1): readonly number[] {
  return position.foundations.map((built, at) => (at === suit ? built + change : built));
}

function turnStock(position: Position, drawMode: DrawMode): Position {
  if (position.stock.length === 0) {
    return { ...position, stock: [...position.waste].reverse(), waste: [] };
  }
  const left = Math.max(0, position.stock.length - drawMode);
  const drawn = position.stock.slice(left).reverse();
  return { ...position, stock: position.stock.slice(0, left), waste: [...position.waste, ...drawn] };
}

// Puts cards on a column's face-up run.
function place(position: Position, index: ColumnIndex, cards: readonly CardId[]): Position {
  const column = position.columns[index]!;
  return {
    ...position,
    columns: withColumn(position, index, { ...column, faceUp: [...column.faceUp, ...cards] }),
  };
}

// Takes cards off the end of a column, then turns its last face-down card over if no face-up card is left.
function lift(position: Position, index: ColumnIndex, count: number): Position {
  const column = position.columns[index]!;
  const faceUp = column.faceUp.slice(0, column.faceUp.length - count);
  const turned = column.faceDown.at(-1);
  if (faceUp.length > 0 || turned === undefined) {
    return { ...position, columns: withColumn(position, index, { ...column, faceUp }) };
  }
  return {
    ...position,
    columns: withColumn(position, index, { faceDown: column.faceDown.slice(0, -1), faceUp: [turned] }),
    score: position.score + Points.CardTurnedOver,
  };
}

function raise(position: Position, card: CardId): Position {
  return {
    ...position,
    foundations: withBuilt(position, suitOf(card), 1),
    score: position.score + Points.CardToFoundation,
  };
}

// The position a move leads to.
// pre: isLegal(position, move)
export function positionAfter(position: Position, move: Move, drawMode: DrawMode): Position {
  switch (move.kind) {
    case 'turn-stock':
      return turnStock(position, drawMode);
    case 'waste-to-foundation': {
      const card = position.waste.at(-1)!;
      return raise({ ...position, waste: position.waste.slice(0, -1) }, card);
    }
    case 'waste-to-column': {
      const card = position.waste.at(-1)!;
      const left = { ...position, waste: position.waste.slice(0, -1), score: position.score + Points.WasteToColumn };
      return place(left, move.column, [card]);
    }
    case 'column-to-foundation': {
      const card = position.columns[move.column]!.faceUp.at(-1)!;
      return raise(lift(position, move.column, 1), card);
    }
    case 'column-to-column': {
      const run = position.columns[move.from]!.faceUp.slice(-move.count);
      return place(lift(position, move.from, move.count), move.to, run);
    }
    case 'foundation-to-column': {
      const card = cardOf(move.suit, position.foundations[move.suit]! - 1);
      const left = {
        ...position,
        foundations: withBuilt(position, move.suit, -1),
        score: position.score + Points.FoundationToColumn,
      };
      return place(left, move.column, [card]);
    }
  }
}

// Finds where a card can be picked up.
// post: 'waste-top' for the last waste card, 'column-run' with every card from this one down for a face-up
//       column card, 'foundation-top' for a foundation's top card, and none for any other card
export function sourceOf(position: Position, card: CardId): Optional<Source> {
  if (position.waste.at(-1) === card) return { kind: 'waste-top' };
  for (const column of COLUMN_INDEXES) {
    const { faceUp } = position.columns[column]!;
    const at = faceUp.indexOf(card);
    if (at >= 0) return { kind: 'column-run', column, count: faceUp.length - at };
  }
  const suit = SUITS.find((candidate) => foundationTop(position, candidate) === card);
  return suit === undefined ? undefined : { kind: 'foundation-top', suit };
}

function movesToTry(source: Source): readonly Move[] {
  switch (source.kind) {
    case 'waste-top':
      return [
        { kind: 'waste-to-foundation' },
        ...COLUMN_INDEXES.map((column): Move => ({ kind: 'waste-to-column', column })),
      ];
    case 'column-run': {
      const { column: from, count } = source;
      const toColumns = COLUMN_INDEXES.map((to): Move => ({ kind: 'column-to-column', from, to, count }));
      return count === 1 ? [{ kind: 'column-to-foundation', column: from }, ...toColumns] : toColumns;
    }
    case 'foundation-top':
      return COLUMN_INDEXES.map((column): Move => ({ kind: 'foundation-to-column', suit: source.suit, column }));
  }
}

// Lists the legal moves of the card or run at a source.
// post: the foundation move first, if legal, then column moves from left to right
export function legalMovesFrom(position: Position, source: Source): readonly Move[] {
  return movesToTry(source).filter((move) => isLegal(position, move));
}

function isKingAtColumnStart(position: Position, source: Source): boolean {
  if (source.kind !== 'column-run') return false;
  const { faceDown, faceUp } = position.columns[source.column]!;
  return faceDown.length === 0 && source.count === faceUp.length && rankOf(faceUp[0]!) === KING;
}

// Picks the move a tap makes: the foundation if the card fits it, otherwise the column with the fewest
// face-down cards, otherwise the leftmost.
// post: none for 'foundation-top' and when nothing is legal; a King that is the first card of a column
//       without face-down cards never moves to another empty column
export function oneTapMove(position: Position, source: Source): Optional<Move> {
  if (source.kind === 'foundation-top') return undefined;
  const moves = legalMovesFrom(position, source).filter(
    (move) => move.kind !== 'column-to-column' || !isKingAtColumnStart(position, source),
  );
  const faceDownAt = (move: Move): number => {
    if (move.kind === 'waste-to-column') return position.columns[move.column]!.faceDown.length;
    if (move.kind === 'column-to-column') return position.columns[move.to]!.faceDown.length;
    return -1;
  };
  return moves.reduce<Optional<Move>>(
    (best, move) => (best === undefined || faceDownAt(move) < faceDownAt(best) ? move : best),
    undefined,
  );
}
