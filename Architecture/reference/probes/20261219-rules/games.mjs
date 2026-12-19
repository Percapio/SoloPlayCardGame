import { writeFileSync } from 'node:fs';
import * as core from './core.mjs';
const sameCards = (p) => { const all = core.cardsIn(p); return all.length === 52 && new Set(all).size === 52; };
const replay = (deal, draw, moves) => moves.reduce((p, m) => core.apply(p, m, draw), core.dealPosition(deal));
const golden = [];
for (const draw of [1, 3]) {
  let wins = 0, offered = 0, openNoOffer = 0, openSeen = 0, badCards = 0, longestFinish = 0, finishTurns = 0; const lengths = []; let shortest = null, scoreLow = Infinity, scoreHigh = -Infinity; const deals = 20000;
  for (let n = 1; n <= deals; n++) {
    let p = core.dealPosition(n); const moves = []; let idle = 0, offeredHere = false, openHere = false;
    while (!core.isWon(p) && idle < 60 && moves.length < 3000) {
      if (!offeredHere && p.columns.every((c) => !c.down.length)) { if (!openHere) { openHere = true; openSeen++; } const finish = core.finishingMoves(p, draw); if (finish.length) { offeredHere = true; offered++; longestFinish = Math.max(longestFinish, finish.length); finishTurns = Math.max(finishTurns, finish.filter((m) => m.kind === 'turn-stock').length); const end = finish.reduce((q, m) => core.apply(q, m, draw), p); if (!core.isWon(end) || !sameCards(end)) badCards++; } }
      const move = core.botMove(p, draw) ?? { kind: 'turn-stock' }; const next = core.apply(p, move, draw); if (!next) break; idle = move.kind === 'turn-stock' ? idle + 1 : 0; p = next; moves.push(move);
    }
    if (openHere && !offeredHere) openNoOffer++;
    if (!sameCards(p)) badCards++;
    if (core.isWon(p)) { wins++; lengths.push(moves.length); scoreLow = Math.min(scoreLow, p.score); scoreHigh = Math.max(scoreHigh, p.score); if (!shortest || moves.length < shortest.moves.length) shortest = { deal: n, draw, moves, score: p.score }; }
  }
  lengths.sort((a, b) => a - b); golden.push(shortest);
  console.log(`draw ${draw}: ${deals} bot games, ${wins} won; moves in a won game: median ${lengths[lengths.length >> 1]}, longest ${lengths.at(-1)}; winning scores ${scoreLow}..${scoreHigh}`);
  console.log(`  games that turned every column card: ${openSeen}; finish offered in ${offered}, never offered in ${openNoOffer}; longest finish ${longestFinish} moves (${finishTurns} stock turns); bad positions ${badCards}`);
  console.log(`  shortest win: deal ${shortest.deal}, ${shortest.moves.length} moves, score ${shortest.score}`);
}
let seed = 20261218; const rand = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed / 4294967296) * n); };
let steps = 0, kinds = {}, lowest = 0;
for (let g = 1; g <= 3000; g++) { const draw = g % 2 ? 1 : 3; let p = core.dealPosition(g * 7919); const moves = []; for (let i = 0; i < 300; i++) { const legal = core.legalMoves(p, draw); if (!legal.length) break; const other = legal.filter((m) => m.kind !== 'turn-stock'); const move = other.length && rand(3) ? other[rand(other.length)] : legal[rand(legal.length)]; const next = core.apply(p, move, draw); if (!sameCards(next)) throw new Error('cards lost'); for (const c of next.columns) for (let k = 1; k < c.up.length; k++) if (core.rankOf(c.up[k - 1]) !== core.rankOf(c.up[k]) + 1 || core.isRed(c.up[k - 1]) === core.isRed(c.up[k])) throw new Error('illegal run'); kinds[move.kind] = (kinds[move.kind] ?? 0) + 1; p = next; moves.push(move); steps++; lowest = Math.min(lowest, p.score); } if (JSON.stringify(replay(g * 7919, draw, moves)) !== JSON.stringify(p)) throw new Error('replay differs'); if (g === 2 || g === 3) golden.push({ deal: g * 7919, draw, moves, score: p.score, end: p }); }
console.log(`random legal play: 3,000 games, ${steps} moves, every position kept 52 distinct cards and legal runs, every replay matched; lowest score ${lowest}`); console.log('  move kinds', JSON.stringify(kinds));
const long = []; let p = core.dealPosition(1); for (let i = 0; i < 10000; i++) { const m = { kind: 'turn-stock' }; long.push(m); p = core.apply(p, m, 1); } for (let i = 0; i < 5; i++) replay(1, 1, long); const t = performance.now(); for (let i = 0; i < 20; i++) replay(1, 1, long); console.log(`replaying 10,000 moves: ${((performance.now() - t) / 20).toFixed(1)} ms`);
const named = (p) => ({ columns: p.columns.map((c) => ({ faceDown: c.down, faceUp: c.up })), stock: p.stock, waste: p.waste, foundations: p.foundations, score: p.score });
const games = golden.map((g) => ({ dealNumber: g.deal, drawMode: g.draw, score: g.score, won: !g.end, moves: g.moves, end: named(replay(g.deal, g.draw, g.moves)) }));
const deals = Object.fromEntries([1, 2, 123456789, 999999999].map((n) => [n, core.shuffledDeck(n).map(core.code).join(' ')]));
writeFileSync('golden-games.json', `{\n"deals": ${JSON.stringify(deals, null, 1)},\n"games": [\n${games.map((g) => JSON.stringify(g)).join(',\n')}\n]\n}\n`);
console.log('golden games', golden.map((g) => `${g.deal}/draw ${g.draw}/${g.moves.length} moves/${g.score}`).join('; '));
