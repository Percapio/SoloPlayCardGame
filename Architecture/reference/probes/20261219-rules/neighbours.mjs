import { shuffledDeck } from './core.mjs';
let total = 0, pairs = 0;
for (const start of [1_000_001, 100_000_001, 250_000_001, 500_000_001, 750_000_001, 998_000_000]) { let fixed = 0, previous = shuffledDeck(start); for (let n = start + 1; n <= start + 1_000_000; n++) { const deck = shuffledDeck(n); for (let i = 0; i < 52; i++) if (deck[i] === previous[i]) fixed++; previous = deck; } total += fixed; pairs += 1_000_000; console.log(`from ${start}: mean ${(fixed / 1e6).toFixed(4)}`); }
console.log(`all six ranges: mean ${(total / pairs).toFixed(5)}, standard error ${(1 / Math.sqrt(pairs)).toFixed(5)}`);
