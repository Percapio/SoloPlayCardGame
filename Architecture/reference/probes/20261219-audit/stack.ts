import './stack.css';
const board = document.getElementById('board')!;
const cards = Array.from({ length: 52 }, (_, card) => { const element = document.createElement('div'); element.className = 'card'; element.dataset['card'] = String(card); board.append(element); return element; });
const place = (card: number, x: number, y: number, depth: number) => { const e = cards[card]!; e.style.transform = `translate(${x}px, ${y}px)`; e.style.zIndex = String(depth); };
const frame = () => new Promise<number>((done) => requestAnimationFrame(done));
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const RUN = [45, 18, 4], FROM = { x: 20, y: 40 }, TO = { x: 560, y: 60 }, FAN = 26, WALL = [50, 51, 49, 48, 47, 46];
const layout = () => { for (let c = 0; c < 52; c++) place(c, 900, 420, c); RUN.forEach((c, i) => place(c, FROM.x, FROM.y + i * FAN, i)); WALL.forEach((c, i) => place(c, 150 + i * 60, 20, 40 + i)); };
const topCard = (x: number, y: number) => { const r = board.getBoundingClientRect(); return Number((document.elementFromPoint(r.x + x, r.y + y) as HTMLElement | null)?.dataset['card'] ?? -1); };
const rectOf = (card: number) => { const b = board.getBoundingClientRect(), r = cards[card]!.getBoundingClientRect(); return { x: r.x - b.x, y: r.y - b.y }; };
async function glide(raise: 'plain' | 'important' | 'inline') {
  layout(); await frame(); await frame();
  RUN.forEach((c, i) => { const e = cards[c]!; e.classList.add('gliding'); if (raise !== 'inline') e.classList.add(`raised-${raise}`); e.style.transform = `translate(${TO.x}px, ${TO.y + i * FAN}px)`; e.style.zIndex = String((raise === 'inline' ? 1000 : 0) + 30 + i); });
  const zIndex = getComputedStyle(cards[RUN[0]!]!).zIndex; let samples = 0, overWall = 0, inOrder = 0; const start = performance.now();
  while (performance.now() - start < 150) { await frame(); const at = rectOf(RUN[2]!); if (at.x > 130 && at.x < 480) { samples++; if (RUN.includes(topCard(at.x + 45, at.y + 10))) overWall++; const lower = rectOf(RUN[1]!); if (topCard(lower.x + 45, lower.y + FAN + 40) === RUN[2] && topCard(lower.x + 45, lower.y + 10) === RUN[1]) inOrder++; } }
  await wait(120); for (const c of RUN) cards[c]!.classList.remove('gliding', `raised-${raise}`); return { zIndex, samples, overWall, inOrder };
}
async function staleCancel() {
  layout(); await frame(); await frame(); const e = cards[RUN[0]!]!; const events: string[] = []; let glideNumber = 1; const start = performance.now();
  for (const type of ['transitionend', 'transitioncancel'] as const) e.addEventListener(type, () => events.push(`${type} during glide ${glideNumber}`));
  e.classList.add('gliding'); e.style.transform = `translate(${TO.x}px, 60px)`; await wait(80); await frame();
  glideNumber = 2; e.style.transform = 'translate(20px, 300px)'; await wait(400); e.classList.remove('gliding'); return { events: [...events], took: Math.round(performance.now() - start) > 0 };
}
async function deadline() {
  layout(); await frame(); await frame(); const e = cards[RUN[0]!]!; const timers = new Map<number, ReturnType<typeof setTimeout>>();
  const show = (card: number, x: number, y: number, depth: number, slide: boolean) => { const el = cards[card]!; clearTimeout(timers.get(card)); if (!slide) { el.classList.remove('gliding'); place(card, x, y, depth); return; } el.classList.add('gliding'); place(card, x, y, 1000 + depth); timers.set(card, setTimeout(() => { el.classList.remove('gliding'); el.style.zIndex = String(depth); }, 240)); };
  let moving = 0, movingLow = 0, last = rectOf(RUN[0]!).x; let running = true;
  void (async () => { while (running) { await frame(); const x = rectOf(RUN[0]!).x; if (Math.abs(x - last) > 0.5) { moving++; if (Number(e.style.zIndex) < 1000) movingLow++; } last = x; } })();
  show(RUN[0]!, 560, 60, 30, true); await wait(80); show(RUN[0]!, 20, 60, 30, true); await wait(230); show(RUN[0]!, 560, 60, 30, true); await wait(310); show(RUN[0]!, 20, 60, 30, true); await wait(400); running = false;
  const settled = e.style.zIndex; show(RUN[0]!, 560, 60, 31, true); await wait(60); show(RUN[0]!, 300, 60, 31, false); const jumped = Math.round(rectOf(RUN[0]!).x); return { moving, movingLow, settled, jumped };
}
async function liftReturn() {
  layout(); await frame(); await frame(); const e = cards[RUN[0]!]!; e.style.transform = 'translate(300px, 200px)'; await frame(); await frame();
  e.classList.add('gliding'); e.style.transform = `translate(${FROM.x}px, ${FROM.y}px)`; await wait(60); await frame(); const mid = Math.round(rectOf(RUN[0]!).x); await wait(250); e.classList.remove('gliding'); return { midway: mid > 25 && mid < 295, end: Math.round(rectOf(RUN[0]!).x) };
}
Object.assign(window, { probe: async () => (await wait(500), { plain: await glide('plain'), important: await glide('important'), inline: await glide('inline'), stale: await staleCancel(), deadline: await deadline(), liftReturn: await liftReturn() }) });
