import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const [, , corePath, goldenPath] = process.argv;
const core = await import(pathToFileURL(corePath));
const golden = JSON.parse(readFileSync(goldenPath, 'utf8'));
const replay = (game, upTo = game.moves.length) => game.moves.slice(0, upTo).reduce((p, m) => core.apply(p, m, game.drawMode), core.dealPosition(game.dealNumber));
let found = null;
for (let deal = 1; deal < 5000 && !found; deal++) {
  let p = core.dealPosition(deal);
  for (let step = 0; step < 200 && !found; step++) {
    for (let from = 0; from < 7 && !found; from++) for (let to = 0; to < 7 && !found; to++) if (from !== to && p.columns[from].up.length >= 2) {
      const after = core.apply(p, { kind: 'column-to-column', from, to, count: 1.5 }, 1);
      if (after && new Set(core.cardsIn(after)).size !== 52) found = { deal, step, from, to, cards: core.cardsIn(after).length };
    }
    const legal = core.legalMoves(p, 1); p = core.apply(p, core.botMove(p, 1) ?? legal[step % legal.length], 1);
  }
}
console.log('2.1 count 1.5:', JSON.stringify(found));
let text = null;
for (let deal = 1; deal < 5000 && !text; deal++) { const p = core.dealPosition(deal);
  for (let c = 0; c < 7 && !text; c++) for (let t = 0; t < 7 && !text; t++) if (c !== t) { const after = core.apply(p, { kind: 'column-to-column', from: String(c), to: t, count: 1 }, 1); if (after && core.cardsIn(after).length !== 52) text = { deal, from: String(c), to: t, cards: core.cardsIn(after).length }; } }
console.log('2.1 from as text:', JSON.stringify(text));
const g = golden.games.find((x) => x.dealNumber === 1359);
console.log('5.1 deal 1359 after 40 moves, face-down cards:', replay(g, 40).columns.reduce((n, c) => n + c.down.length, 0));
for (const gm of golden.games) { let first = null; for (let i = 0; i <= gm.moves.length; i++) if (core.finishingMoves(replay(gm, i), gm.drawMode).length) { first = i; break; } console.log('finish first offered: deal', gm.dealNumber, 'after', first, 'moves of', gm.moves.length); }
console.log('2.2 finishing_moves on a fresh deal:', core.finishingMoves(core.dealPosition(1), 1).length, 'moves');
for (const size of [1e6, 1e7, 5e7]) { const typed = ' '.repeat(size) + '7'; const t = performance.now(); const ok = /^[\d ]+$/.test(typed) && Number(typed.replaceAll(' ', '')); console.log('7.1', size, 'characters:', (performance.now() - t).toFixed(1), 'ms ->', ok); }
