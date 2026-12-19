import { RANKS_PER_SUIT, SUITS, type CardId } from './cards';
import { shuffledDeck, type DealNumber } from './shuffle';

export const COLUMN_COUNT = 7;

// Lists run from the bottom of a pile to the top.
export interface Column {
  readonly faceDown: readonly CardId[];
  readonly faceUp: readonly CardId[];
}

// Invariants: each of the 52 cards is in exactly one place; every faceUp list is a run; a column with
// face-down cards has at least one face-up card.
export interface Position {
  readonly columns: readonly Column[];
  // The last card is drawn next.
  readonly stock: readonly CardId[];
  // The last card is playable.
  readonly waste: readonly CardId[];
  // How many cards are built, by Suit.
  readonly foundations: readonly number[];
  readonly score: number;
}

// Deals the columns row by row, as by hand: row r puts one card on each of columns r..6.
// pre:  dealNumber in 1..999_999_999
// post: the first card of row r is column r's face-up card and the others lie face down; the stock is the
//       other 24 cards, with deck[28] drawn first; waste and foundations are empty; score is 0
export function dealPosition(dealNumber: DealNumber): Position {
  const deck = shuffledDeck(dealNumber);
  const faceDown: CardId[][] = Array.from({ length: COLUMN_COUNT }, () => []);
  const faceUp: CardId[][] = Array.from({ length: COLUMN_COUNT }, () => []);
  let dealt = 0;
  for (let row = 0; row < COLUMN_COUNT; row++) {
    for (let column = row; column < COLUMN_COUNT; column++) {
      const pile = column === row ? faceUp : faceDown;
      pile[column]!.push(deck[dealt++]!);
    }
  }
  return {
    columns: faceDown.map((cards, column) => ({ faceDown: cards, faceUp: faceUp[column]! })),
    stock: deck.slice(dealt).reverse(),
    waste: [],
    foundations: SUITS.map(() => 0),
    score: 0,
  };
}

// True when all four foundations hold 13 cards.
export function isWon(position: Position): boolean {
  return position.foundations.every((built) => built === RANKS_PER_SUIT);
}
