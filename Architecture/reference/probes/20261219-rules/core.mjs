export const MAX_DEAL = 999_999_999;
export const suitOf = (c) => Math.floor(c / 13), rankOf = (c) => c % 13, isRed = (c) => suitOf(c) === 1 || suitOf(c) === 2;
export const code = (c) => 'A23456789TJQK'[rankOf(c)] + 'SHDC'[suitOf(c)];
export function shuffledDeck(dealNumber) {
  let a = 0, b = dealNumber >>> 0, c = 0, counter = 1;
  const next = () => { const out = (a + b + counter) >>> 0; counter = (counter + 1) >>> 0; a = (b ^ (b >>> 9)) >>> 0; b = (c + (c << 3)) >>> 0; c = (((c << 21) | (c >>> 11)) + out) >>> 0; return out; };
  for (let i = 0; i < 15; i++) next();
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let last = 51; last > 0; last--) { const pick = Math.floor((next() * (last + 1)) / 4294967296); const held = deck[last]; deck[last] = deck[pick]; deck[pick] = held; }
  return deck;
}
export function dealPosition(dealNumber) {
  const deck = shuffledDeck(dealNumber); const columns = Array.from({ length: 7 }, () => ({ down: [], up: [] })); let at = 0;
  for (let row = 0; row < 7; row++) for (let c = row; c < 7; c++) (c === row ? columns[c].up : columns[c].down).push(deck[at++]);
  return { columns, stock: deck.slice(28).reverse(), waste: [], foundations: [0, 0, 0, 0], score: 0 };
}
const canStack = (card, onto) => (onto === undefined ? rankOf(card) === 12 : isRed(onto) !== isRed(card) && rankOf(onto) === rankOf(card) + 1);
const goesUp = (p, card) => p.foundations[suitOf(card)] === rankOf(card);
const columnEnd = (column) => column.up[column.up.length - 1];
export function apply(p, move, draw) {
  const withColumn = (columns, i, next) => columns.map((c, k) => (k === i ? next : c));
  const take = (column, count) => { const up = column.up.slice(0, column.up.length - count); if (up.length || !column.down.length) return [{ down: column.down, up }, 0]; return [{ down: column.down.slice(0, -1), up: [column.down[column.down.length - 1]] }, 5]; };
  const raise = (f, suit, by) => f.map((n, s) => (s === suit ? n + by : n));
  switch (move.kind) {
    case 'turn-stock': { if (!p.stock.length && !p.waste.length) return null; if (!p.stock.length) return { ...p, stock: [...p.waste].reverse(), waste: [] }; const n = Math.min(draw, p.stock.length); return { ...p, stock: p.stock.slice(0, -n), waste: [...p.waste, ...p.stock.slice(-n).reverse()] }; }
    case 'waste-to-column': { const card = p.waste[p.waste.length - 1], to = p.columns[move.column]; if (card === undefined || !to || !canStack(card, columnEnd(to))) return null; return { ...p, waste: p.waste.slice(0, -1), columns: withColumn(p.columns, move.column, { down: to.down, up: [...to.up, card] }), score: p.score + 5 }; }
    case 'waste-to-foundation': { const card = p.waste[p.waste.length - 1]; if (card === undefined || !goesUp(p, card)) return null; return { ...p, waste: p.waste.slice(0, -1), foundations: raise(p.foundations, suitOf(card), 1), score: p.score + 10 }; }
    case 'column-to-foundation': { const from = p.columns[move.column], card = from && columnEnd(from); if (card === undefined || !goesUp(p, card)) return null; const [left, bonus] = take(from, 1); return { ...p, columns: withColumn(p.columns, move.column, left), foundations: raise(p.foundations, suitOf(card), 1), score: p.score + 10 + bonus }; }
    case 'column-to-column': { const from = p.columns[move.from], to = p.columns[move.to]; if (!from || !to || move.from === move.to || !(move.count >= 1 && move.count <= from.up.length)) return null; const run = from.up.slice(-move.count); if (!canStack(run[0], columnEnd(to))) return null; const [left, bonus] = take(from, move.count); return { ...p, columns: withColumn(withColumn(p.columns, move.from, left), move.to, { down: to.down, up: [...to.up, ...run] }), score: p.score + bonus }; }
    case 'foundation-to-column': { const n = p.foundations[move.suit], to = p.columns[move.column]; if (!n || !to) return null; const card = move.suit * 13 + n - 1; if (!canStack(card, columnEnd(to))) return null; return { ...p, foundations: raise(p.foundations, move.suit, -1), columns: withColumn(p.columns, move.column, { down: to.down, up: [...to.up, card] }), score: p.score - 15 }; }
  }
  return null;
}
export const isWon = (p) => p.foundations.every((n) => n === 13);
export function legalMoves(p, draw) {
  const all = [{ kind: 'turn-stock' }, { kind: 'waste-to-foundation' }];
  for (let c = 0; c < 7; c++) { all.push({ kind: 'waste-to-column', column: c }, { kind: 'column-to-foundation', column: c }); for (let s = 0; s < 4; s++) all.push({ kind: 'foundation-to-column', suit: s, column: c }); for (let t = 0; t < 7; t++) for (let n = 1; n <= p.columns[c].up.length; n++) all.push({ kind: 'column-to-column', from: c, to: t, count: n }); }
  return all.filter((m) => apply(p, m, draw));
}
export function finishingMoves(start, draw) {
  if (isWon(start) || start.columns.some((c) => c.down.length)) return [];
  const moves = []; let p = start, idle = 0;
  while (!isWon(p)) {
    let move = null;
    for (let c = 0; c < 7 && !move; c++) if (columnEnd(p.columns[c]) !== undefined && goesUp(p, columnEnd(p.columns[c]))) move = { kind: 'column-to-foundation', column: c };
    if (!move && p.waste.length && goesUp(p, p.waste[p.waste.length - 1])) move = { kind: 'waste-to-foundation' };
    if (move) idle = 0; else { const left = p.stock.length + p.waste.length; if (!left || ++idle > 2 * (Math.ceil(left / draw) + 1)) return []; move = { kind: 'turn-stock' }; }
    p = apply(p, move, draw); moves.push(move);
  }
  return moves;
}
export const cardsIn = (p) => [...p.stock, ...p.waste, ...p.columns.flatMap((c) => [...c.down, ...c.up]), ...p.foundations.flatMap((n, s) => Array.from({ length: n }, (_, r) => s * 13 + r))];
export function botMove(p, draw) {
  const floor = Math.min(...p.foundations) + 1; const ends = p.columns.map(columnEnd); const top = p.waste[p.waste.length - 1];
  for (let c = 0; c < 7; c++) if (ends[c] !== undefined && goesUp(p, ends[c]) && rankOf(ends[c]) <= floor) return { kind: 'column-to-foundation', column: c };
  if (top !== undefined && goesUp(p, top) && rankOf(top) <= floor) return { kind: 'waste-to-foundation' };
  const sources = p.columns.map((c, i) => ({ c, i })).filter(({ c }) => c.down.length && c.up.length).sort((x, y) => y.c.down.length - x.c.down.length);
  for (const { c, i } of sources) for (let t = 0; t < 7; t++) if (t !== i && canStack(c.up[0], ends[t])) return { kind: 'column-to-column', from: i, to: t, count: c.up.length };
  if (top !== undefined) for (let t = 0; t < 7; t++) if (canStack(top, ends[t])) return { kind: 'waste-to-column', column: t };
  for (let c = 0; c < 7; c++) if (ends[c] !== undefined && goesUp(p, ends[c])) return { kind: 'column-to-foundation', column: c };
  if (top !== undefined && goesUp(p, top)) return { kind: 'waste-to-foundation' };
  return null;
}
