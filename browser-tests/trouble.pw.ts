import { DrawMode, newGame, oneTapMove, sourceOf, type Game } from '../src/core';
import { expect, test } from './fixture';
import { afterMove, Player } from './player';

const QUEEN_OF_SPADES = 11;
const BLOCKED_PICTURE = /cards\/(QS|back)\.svg|Failed to load resource/;

function dealShowing(card: number): Game {
  for (let dealNumber = 1; ; dealNumber++) {
    const game = newGame(dealNumber, DrawMode.One);
    if (game.position.columns.some((column) => column.faceUp.includes(card))) return game;
  }
}

test.describe('B9 pictures', () => {
  test('a missing face shows its text and the game plays on', async ({ page, faults }) => {
    faults.allow(BLOCKED_PICTURE);
    await page.route('**/cards/QS.svg', (route) => route.abort());
    const player = new Player(page);
    await player.openDeal(dealShowing(QUEEN_OF_SPADES).dealNumber);
    const queen = page.locator('[data-card="QS"]');
    await expect(queen.locator('.name')).toHaveText('Q♠');
    await expect(queen.locator('.name')).toBeVisible();
    await expect(queen.locator('.face')).toBeHidden();
    await expect(page.locator('.face.missing')).toHaveCount(1);
    const notice = page.locator('[data-notice="pictures-missing"]');
    await expect(notice).toBeVisible();
    await player.turnStock();
    await player.expectShown();
    await notice.getByRole('button', { name: 'Close' }).click();
    await expect(notice).toBeHidden();
  });

  test('a missing back gives no card away', async ({ page, faults }) => {
    faults.allow(BLOCKED_PICTURE);
    await page.route('**/cards/back.svg', (route) => route.abort());
    const player = new Player(page);
    await player.openDeal(1);
    await expect(page.locator('[data-notice="pictures-missing"]')).toBeVisible();
    const hidden = page.locator('.card:not(.face-up)');
    await expect(hidden).toHaveCount(45);
    const shown = await hidden.evaluateAll((cards) =>
      cards.map((card) =>
        ['.name', '.face', '.back', '.back-picture'].map((part) => getComputedStyle(card.querySelector(part)!).visibility).join(),
      ),
    );
    expect(new Set(shown)).toEqual(new Set(['hidden,hidden,visible,hidden']));
    await player.turnStock();
    await player.expectShown();
  });

  test('the board waits for a late picture, also when the window is resized', async ({ page }) => {
    let letThrough = (): void => {};
    const held = new Promise<void>((resolve) => {
      letThrough = resolve;
    });
    await page.route('**/cards/QS.svg', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('.card')).toHaveCount(52);
    await page.waitForTimeout(500);
    await page.setViewportSize({ width: 1200, height: 700 });
    await page.waitForTimeout(300);
    await expect(page.locator('#board')).toBeHidden();
    letThrough();
    await expect(page.locator('#board')).toBeVisible();
    await expect(page.locator('.notice:visible')).toHaveCount(0);
  });

  test('a picture that never comes stops holding the board back, and may still arrive', async ({ page }) => {
    let letThrough = (): void => {};
    const held = new Promise<void>((resolve) => {
      letThrough = resolve;
    });
    await page.route('**/cards/QS.svg', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/', { waitUntil: 'commit' });
    const notice = page.locator('[data-notice="pictures-missing"]');
    await expect(page.locator('#board')).toBeVisible({ timeout: 10_000 });
    await expect(notice).toBeVisible();
    letThrough();
    await expect(notice).toBeHidden();
  });
});

test.describe('B10 a window that is too small', () => {
  const LARGE = { width: 1440, height: 810 };
  const SMALL = { width: 600, height: 380 };

  test('replaces the board and keeps the game', async ({ page }) => {
    const player = new Player(page);
    await player.openDeal(9, DrawMode.Three);
    await player.turnStock();
    await page.setViewportSize(SMALL);
    const notice = page.locator('[data-notice="window-too-small"]');
    await expect(notice).toBeVisible();
    await expect(page.locator('#board')).toBeHidden();
    await expect(page.locator('#rail')).toBeHidden();
    const time = await page.locator('#rail-time').textContent();
    await page.waitForTimeout(2_200);
    await page.setViewportSize(LARGE);
    await expect(notice).toBeHidden();
    const seconds = (text: string | null): number => Number(text!.split(':')[1]);
    expect(seconds(await page.locator('#rail-time').textContent()) - seconds(time)).toBeLessThanOrEqual(1);
    await player.expectShown();
  });

  test('shows the notice when the page opens small', async ({ page }) => {
    await page.setViewportSize(SMALL);
    await page.goto('/');
    await expect(page.locator('[data-notice="window-too-small"]')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.locator('#board')).toBeHidden();
    await page.setViewportSize(LARGE);
    await expect(page.locator('#board')).toBeVisible();
    await expect(page.locator('.notice:visible')).toHaveCount(0);
  });
});

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`B11 gliding with motion preference ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const player = new Player(page);
    await player.openDeal(1);
    await page.evaluate(() => {
      const glided = new Set<string>();
      new MutationObserver((changes) => {
        for (const { target } of changes) {
          if (target instanceof HTMLElement && target.classList.contains('gliding')) glided.add(target.dataset['card']!);
        }
        document.title = `glided ${glided.size}`;
      }).observe(document.getElementById('board')!, { subtree: true, attributeFilter: ['class'] });
    });
    await player.turnStock();
    const card = player.game.position.columns
      .map((column) => column.faceUp.at(-1)!)
      .find((candidate) => oneTapMove(player.game.position, sourceOf(player.game.position, candidate)!) !== undefined);
    if (card !== undefined) {
      const move = oneTapMove(player.game.position, sourceOf(player.game.position, card)!)!;
      await player.tap(card);
      player.game = afterMove(player.game, move);
    }
    await player.expectShown();
    await expect(page).toHaveTitle(reducedMotion === 'reduce' ? 'glided 0' : /^glided [1-9]/);
  });
}
