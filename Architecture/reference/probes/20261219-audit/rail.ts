import './rail.css';
const V = { edge: 0.17, pileGap: 0.08 }, X = { edge: 0.36, railGap: 0.42, columnGap: 0.14 }, ASPECT = 5 / 7;
const rail = document.getElementById('rail')!;
Object.assign(window, { fit: (share: number) => {
  const scale = Math.min(innerHeight / (4 + 3 * V.pileGap + 2 * V.edge), innerWidth / ((2 * X.edge + 2 + 2 * X.railGap + 7 + 6 * X.columnGap) * ASPECT), 260), width = scale * ASPECT;
  Object.assign(rail.style, { left: `${(X.edge - 0.05) * width}px`, top: `${2.79 * scale}px`, width: `${1.1 * width}px`, height: `${1.62 * scale}px`, fontSize: `${share * scale}px` });
  const box = rail.getBoundingClientRect(); const faults: string[] = []; let bottom = 0;
  for (const row of rail.querySelectorAll('dl > div, button')) { const r = row.getBoundingClientRect(); bottom = Math.max(bottom, r.bottom); const range = document.createRange(); range.selectNodeContents(row); const text = range.getBoundingClientRect(); if (text.width > r.width + 0.5 || text.height > r.height + 0.5 || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5 || row.scrollWidth > row.clientWidth) faults.push(row.textContent ?? ''); const dt = row.querySelector('dt'), dd = row.querySelector('dd'); if (dt && dd && dd.getBoundingClientRect().left - dt.getBoundingClientRect().right < 3) faults.push(`tight ${row.textContent}`); }
  return { card: Math.round(scale), font: Number((share * scale).toFixed(1)), box: `${box.width.toFixed(0)}x${box.height.toFixed(0)}`, row: Number(rail.querySelector('dl > div')!.getBoundingClientRect().height.toFixed(1)), faults }; } });
