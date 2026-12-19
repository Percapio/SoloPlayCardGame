import { shuffledDeck, code } from './core.mjs';
const deals = 1_000_000; const cells = new Float64Array(52 * 52); const seen = new Set(); let fixed = 0, previous = null, duplicates = 0;
for (let n = 1; n <= deals; n++) { const deck = shuffledDeck(n); let key = 0; for (let i = 0; i < 52; i++) { cells[i * 52 + deck[i]]++; if (previous && previous[i] === deck[i]) fixed++; if (i < 9) key = key * 52 + deck[i]; } if (seen.has(key)) duplicates++; seen.add(key); previous = deck; }
const expected = deals / 52; let chi = 0; for (const count of cells) chi += (count - expected) ** 2 / expected; const df = 51 * 51;
console.log(`deals 1..${deals}: position-by-card chi-square ${chi.toFixed(0)} on ${df} degrees of freedom, z ${((chi - df) / Math.sqrt(2 * df)).toFixed(2)}`);
console.log(`cards in the same place in deal n and n+1: mean ${(fixed / (deals - 1)).toFixed(4)} (unrelated shuffles: 1.0000, standard error 0.0010)`);
console.log(`deals sharing their first nine cards: ${duplicates}`);
for (const n of [1, 2, 123456789, 999999999]) { const deck = shuffledDeck(n); console.log(`deal ${n}: ${new Set(deck).size === 52 ? 'permutation' : 'BROKEN'}\n  ${deck.map(code).join(' ')}`); }
