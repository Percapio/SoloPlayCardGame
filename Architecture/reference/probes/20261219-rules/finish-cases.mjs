import { readFileSync, writeFileSync } from 'node:fs';
import * as core from './core.mjs';
const wanted = [{ draw: 1, offered: true }, { draw: 3, offered: true }, { draw: 3, offered: false }]; const cases = [];
for (const { draw, offered } of wanted) search: for (let n = 1; n <= 20000; n++) {
  let p = core.dealPosition(n), idle = 0; const moves = [];
  while (!core.isWon(p) && idle < 60 && moves.length < 3000) {
    if (p.columns.every((c) => !c.down.length)) { const plan = core.finishingMoves(p, draw); const turns = plan.filter((m) => m.kind === 'turn-stock').length; if (offered ? turns > 0 : !plan.length) { cases.push({ dealNumber: n, drawMode: draw, offered, moves, finish: plan }); console.log(`draw ${draw}, offered ${offered}: deal ${n} after ${moves.length} moves, finish ${plan.length} moves (${turns} stock turns), stock and waste ${p.stock.length + p.waste.length}`); break search; } }
    const move = core.botMove(p, draw) ?? { kind: 'turn-stock' }; const next = core.apply(p, move, draw); if (!next) break; p = next; idle = move.kind === 'turn-stock' ? idle + 1 : 0; moves.push(move);
  }
}
const path = new URL('./golden-games.json', import.meta.url); const golden = JSON.parse(readFileSync(path, 'utf8')); golden.finishes = cases;
writeFileSync(path, `{\n"deals": ${JSON.stringify(golden.deals, null, 1)},\n"games": [\n${golden.games.map((g) => JSON.stringify(g)).join(',\n')}\n],\n"finishes": [\n${golden.finishes.map((f) => JSON.stringify(f)).join(',\n')}\n]\n}\n`);
