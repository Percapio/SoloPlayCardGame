export const Suit = { Spades: 0, Hearts: 1, Diamonds: 2, Clubs: 3 } as const;
export type Suit = (typeof Suit)[keyof typeof Suit];

// 0 is the Ace, 12 the King.
export type Rank = number;

// rank + 13 * suit, so 0..51.
export type CardId = number;

export const SUITS: readonly Suit[] = [Suit.Spades, Suit.Hearts, Suit.Diamonds, Suit.Clubs];
export const RANKS_PER_SUIT = 13;
export const DECK_SIZE = 52;
export const KING: Rank = 12;

export function rankOf(card: CardId): Rank {
  return card % RANKS_PER_SUIT;
}

export function suitOf(card: CardId): Suit {
  return Math.floor(card / RANKS_PER_SUIT) as Suit;
}

export function isRed(card: CardId): boolean {
  const suit = suitOf(card);
  return suit === Suit.Hearts || suit === Suit.Diamonds;
}

export function cardOf(suit: Suit, rank: Rank): CardId {
  return suit * RANKS_PER_SUIT + rank;
}
