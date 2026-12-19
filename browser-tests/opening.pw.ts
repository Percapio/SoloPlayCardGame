import { DrawMode } from '../src/core';
import { codeOf, Player } from './player';
import { expect, test } from './fixture';

test('B0 the page opens with nothing missing and no error', async ({ page, browser }, testInfo) => {
  console.log(`${testInfo.project.name} ${browser.version()}`);
  await new Player(page).open();
  await expect(page).toHaveTitle('Solitaire');
  await expect(page.locator('.card')).toHaveCount(52);
  await expect(page.locator('.card.face-up')).toHaveCount(7);
  await expect(page.locator('#notices .notice:visible')).toHaveCount(0);
  const sizes = await page.$$eval('.card img', (pictures) => pictures.map((picture) => (picture as HTMLImageElement).naturalWidth));
  expect(sizes).toHaveLength(104);
  expect(Math.min(...sizes)).toBeGreaterThan(0);
});

test('B0 each opening deals another random game, draw one', async ({ page }) => {
  const player = new Player(page);
  await player.open();
  const first = await page.locator('#rail-deal').textContent();
  expect(await page.locator('#rail-draw').textContent()).toBe('1');
  await player.open();
  expect(await page.locator('#rail-deal').textContent()).not.toBe(first);
});

test('B1 a typed deal matches the rules engine', async ({ page }) => {
  const player = new Player(page);
  await player.openDeal(123_456_789, DrawMode.Three);
  await player.expectShown();
  const faceUp = await page.$$eval('.card.face-up', (cards) => cards.map((card) => (card as HTMLElement).dataset['card']));
  const expected = player.game.position.columns.map((column) => codeOf(column.faceUp[0]!));
  expect([...faceUp].sort()).toEqual([...expected].sort());
  await expect(page.getByRole('img', { name: 'Seven of diamonds' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Face-down card' })).toHaveCount(45);
});

for (const [width, height] of [[1024, 576], [684, 385]] as const) {
  test(`B12 every rail row fits at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await new Player(page).openDeal(999_999_999);
    const tooLarge = await page.$$eval('#rail dl > div, #rail button', (rows) => {
      const rail = document.getElementById('rail')!.getBoundingClientRect();
      return rows
        .filter((row) => {
          const box = row.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(row);
          const text = range.getBoundingClientRect();
          const [label, value] = [row.querySelector('dt'), row.querySelector('dd')];
          const touching =
            label !== null && value !== null && value.getBoundingClientRect().left - label.getBoundingClientRect().right < 2;
          return (
            touching ||
            row.scrollWidth > row.clientWidth ||
            text.height > box.height + 0.5 ||
            box.right > rail.right + 0.5 ||
            box.bottom > rail.bottom + 0.5
          );
        })
        .map((row) => row.textContent);
    });
    expect(tooLarge).toEqual([]);
  });
}
