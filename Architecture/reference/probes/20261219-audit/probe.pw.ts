import { test as base } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const test = base.extend<{ site: { origin: string; requests: string[] }; say: (line: string) => Promise<void> }>({
  site: async ({}, use) => { const requests: string[] = []; const server = createServer(async (request, response) => { const path = new URL(request.url ?? '/', 'http://x').pathname; try { const body = await readFile(join('dist', path)); requests.push(`${path} 200`); response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body); } catch { requests.push(`${path} 404`); response.writeHead(404).end(); } }); await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready)); const address = server.address(); await use({ origin: `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`, requests }); server.closeAllConnections(); server.close(); },
  say: async ({}, use, info) => { await use((line) => appendFile('out.txt', `${info.project.name.padEnd(7)} ${line}\n`)); },
});
for (const page_name of ['index', 'noicon']) test(`icon ${page_name}`, async ({ page, site, say, browser }) => {
  const errors: string[] = []; page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message)); page.on('requestfailed', (r) => errors.push(`failed ${r.url()}`));
  await page.goto(`${site.origin}/${page_name}.html`); await page.waitForTimeout(2500);
  await say(`${page_name === 'index' ? 'icon link ' : 'no link   '}: server saw ${site.requests.filter((r) => /icon|back/.test(r)).join(', ') || 'no icon request'}; console errors ${errors.length}${errors.length ? ` (${errors.join(' | ').replaceAll(site.origin, '')})` : ''}${page_name === 'index' ? `; version ${browser.version()}` : ''}`);
});
test('stack', async ({ page, site, say }) => {
  const errors: string[] = []; page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${site.origin}/stack.html`); const found = await page.evaluate(() => (window as unknown as { probe: () => Promise<Record<string, unknown>> }).probe());
  for (const [name, value] of Object.entries(found)) await say(`stack ${name.padEnd(10)}: ${JSON.stringify(value)}`); await say(`stack console errors: ${errors.length}`);
});
for (const mode of ['keep', 'release', 'release-board', 'release-page', 'release-mousedown']) test(`capture ${mode}`, async ({ page, site, say }) => {
  const taken = () => page.evaluate(() => { const w = window as unknown as { taken: () => string[]; selected: () => number }; return { log: w.taken().join(' > ') || 'none', selected: w.selected(), open: (document.getElementById('dialog') as HTMLDialogElement).open }; });
  const press = async () => { await page.mouse.move(100, 30); await page.mouse.down(); await page.mouse.move(160, 140, { steps: 4 }); };
  await page.goto(`${site.origin}/capture.html#${mode}`); const name = mode.padEnd(17);
  await press(); await page.keyboard.press('i'); await page.mouse.move(760, 70, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(100); const first = await taken(); await say(`capture ${name} interrupt  : ${first.log}; selected ${first.selected} characters`);
  await page.mouse.click(760, 70); await page.waitForTimeout(100); await say(`capture ${name} next click : ${(await taken()).log}`);
  await press(); await page.keyboard.press('n'); await page.waitForTimeout(100); const second = await taken(); await say(`capture ${name} open dialog: ${second.log}; dialog open ${second.open}`);
  if (!second.open) { await page.mouse.up(); await page.waitForTimeout(100); await say(`capture ${name} after up   : ${(await taken()).log}`); return; }
  const box = (await page.locator('#start').boundingBox())!; await page.mouse.move(box.x + 5, box.y + 5, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(100); await say(`capture ${name} release btn: ${(await taken()).log}`);
  await page.mouse.click(box.x + 5, box.y + 5); await page.waitForTimeout(100); await say(`capture ${name} next click : ${(await taken()).log}`);
  await page.locator('#deal').click(); await page.keyboard.type('123'); await page.locator('#deal').dblclick(); await page.keyboard.type('456'); await say(`capture ${name} typing     : ${await page.locator('#deal').inputValue()}`);
});
test('rail', async ({ page, site, say }, info) => {
  await page.goto(`${site.origin}/rail.html`);
  for (const [width, height] of [[1024, 576], [684, 385], [1440, 810], [1920, 950]] as const) { await page.setViewportSize({ width, height }); for (const share of [0.105, 0.1, 0.095]) { const fit = await page.evaluate((s) => (window as unknown as { fit: (s: number) => { faults: string[] } }).fit(s), share); await say(`rail ${width}x${height} share ${share}: ${JSON.stringify(fit)}`); if (share === 0.095 && width < 1100) await page.screenshot({ path: `shots/${info.project.name}-${width}.png`, clip: { x: 0, y: height * 0.55, width: 200, height: height * 0.45 } }); } }
});
