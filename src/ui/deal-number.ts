import { MAX_DEAL_NUMBER, MIN_DEAL_NUMBER, type DealNumber, type Optional } from '../core';
import { MAX_TYPED_LENGTH } from './tuning';

const TWO_TO_THE_53 = 2 ** 53;

// Reads a typed deal number.
// post: digits with optional spaces, in range; anything else is none. Text longer than MAX_TYPED_LENGTH is
//       none without being read. The field itself sets no length limit, because a long paste cut short
//       could leave a different, valid number
export function parseDealNumber(typed: string): Optional<DealNumber> {
  if (typed.length > MAX_TYPED_LENGTH) return undefined;
  const digits = typed.replaceAll(/\s/g, '');
  if (!/^[0-9]+$/.test(digits)) return undefined;
  const dealNumber = Number(digits);
  return dealNumber >= MIN_DEAL_NUMBER && dealNumber <= MAX_DEAL_NUMBER ? dealNumber : undefined;
}

// A whole number from 0 to 2^53 - 1 from the browser's cryptographic source.
function random53Bits(): number {
  const [high, low] = crypto.getRandomValues(new Uint32Array(2));
  return (high! >>> 5) * 2 ** 26 + (low! >>> 6);
}

// Picks a deal number at random.
// post: every number in range is equally likely to within one part in a million
export function randomDealNumber(random53: () => number = random53Bits): DealNumber {
  return MIN_DEAL_NUMBER + Math.floor((random53() / TWO_TO_THE_53) * MAX_DEAL_NUMBER);
}
