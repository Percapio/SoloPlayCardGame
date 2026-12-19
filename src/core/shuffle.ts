import { DECK_SIZE, type CardId } from './cards';

// 1..999_999_999
export type DealNumber = number;

export const MIN_DEAL_NUMBER: DealNumber = 1;
export const MAX_DEAL_NUMBER: DealNumber = 999_999_999;

const TWO_TO_THE_32 = 4_294_967_296;
const WARM_UP_DRAWS = 15;

// Shuffles the deck for one deal number. Frozen at the first release (PROJECT.md R3): deal numbers, saves
// and links depend on every step. The golden deals define the order.
// pre:  dealNumber in 1..999_999_999
// post: a permutation of 0..51 whose element 0 is dealt first; the same number gives the same deck in
//       every engine
export function shuffledDeck(dealNumber: DealNumber): readonly CardId[] {
  let a = 0;
  let b = dealNumber >>> 0;
  let c = 0;
  let counter = 1;
  const nextRandom = (): number => {
    const drawn = (a + b + counter) >>> 0;
    const previousC = c;
    counter = (counter + 1) >>> 0;
    a = (b ^ (b >>> 9)) >>> 0;
    b = (previousC + (previousC << 3)) >>> 0;
    c = (((previousC << 21) | (previousC >>> 11)) + drawn) >>> 0;
    return drawn;
  };
  for (let draw = 0; draw < WARM_UP_DRAWS; draw++) nextRandom();
  const deck: CardId[] = Array.from({ length: DECK_SIZE }, (_, card) => card);
  for (let last = DECK_SIZE - 1; last >= 1; last--) {
    const pick = Math.floor((nextRandom() * (last + 1)) / TWO_TO_THE_32);
    const held = deck[last]!;
    deck[last] = deck[pick]!;
    deck[pick] = held;
  }
  return deck;
}
