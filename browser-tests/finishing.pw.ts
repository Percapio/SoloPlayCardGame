import { DrawMode, finishingMoves, newGame } from '../src/core';
import { goldenGame } from '../tests/golden';
import { expect, test, type PageFaults } from './fixture';
import { Player } from './player';

const RECORD = goldenGame(13_202);
const MOVES_BEFORE_FINISH = 70;

// Golden game 13202 up to the first offered finish.
async function playToFinish(player: Player): Promise<number> {
  await player.openDeal(RECORD.dealNumber, RECORD.drawMode);
  await player.makeAll(RECORD.moves.slice(0, MOVES_BEFORE_FINISH - 1));
  await expect(player.page.locator('#rail-finish')).toBeHidden();
  await player.makeAll(RECORD.moves.slice(MOVES_BEFORE_FINISH - 1, MOVES_BEFORE_FINISH));
  await expect(player.page.locator('#rail-finish')).toBeVisible();
  return MOVES_BEFORE_FINISH + finishingMoves(player.game.position, RECORD.drawMode).length;
}

test.describe('B7 finish', () => {
  test.setTimeout(90_000);

  test('plays the game to a win', async ({ page }) => {
    const player = new Player(page);
    const movesAtWin = await playToFinish(player);
    await page.click('#rail-finish');
    await expect(page.locator('#rail-finish')).toBeHidden();
    await expect(page.locator('#rail-undo')).toBeDisabled();
    await expect(page.locator('#win-panel')).toBeVisible();
    await expect(page.locator('#win-moves')).toHaveText(String(movesAtWin));
    await expect(page.locator('#rail-moves')).toHaveText(String(movesAtWin));
    const winTime = await page.locator('#win-time').textContent();
    expect(winTime).toMatch(/^\d+:\d\d$/);
    await expect(page.locator('#rail-time')).toHaveText(winTime!);
    await page.waitForTimeout(1_300);
    await expect(page.locator('#rail-time')).toHaveText(winTime!);

    await page.click('#win-replay');
    player.game = newGame(RECORD.dealNumber, DrawMode.One);
    await player.expectShown();
    await expect(page.locator('#rail-time')).toHaveText('0:00');
    await expect(page.locator('#win-panel')).toBeHidden();
  });

  test('a new game stops it', async ({ page }) => {
    const player = new Player(page);
    const movesAtWin = await playToFinish(player);
    await page.click('#rail-finish');
    await page.click('#rail-new-game');
    await page.fill('#deal-number', '5');
    await page.click('#new-game-start');
    const movesAtStart = Number(await page.locator('#rail-moves').textContent());
    expect(movesAtStart).toBeLessThan(movesAtWin);
    player.game = newGame(5, DrawMode.One);
    await player.expectShown();
    await page.waitForTimeout(400);
    await player.expectShown();
  });

  for (const button of ['Cancel', 'Start'] as const) {
    test(`a win behind the new game dialog, then ${button}`, async ({ page }) => {
      const player = new Player(page);
      const movesAtWin = await playToFinish(player);
      await page.click('#rail-finish');
      await page.click('#rail-new-game');
      await expect(page.locator('#rail-moves')).toHaveText(String(movesAtWin));
      await expect(page.locator('#win-panel')).toBeHidden();
      await page.getByRole('button', { name: button, exact: true }).click();
      await expect(page.locator('#new-game')).toBeHidden();
      if (button === 'Cancel') {
        await expect(page.locator('#win-panel')).toBeVisible();
      } else {
        await page.waitForTimeout(300);
        await expect(page.locator('#win-panel')).toBeHidden();
        await expect(page.locator('#rail-moves')).toHaveText('0');
      }
    });
  }
});

test.describe('B13 an unexpected error', () => {
  test.setTimeout(90_000);
  const allowOurs = (faults: PageFaults): void => faults.allow(/raised by the test/);

  test('during a finish stops it, and undo clears the notice', async ({ page, faults }) => {
    allowOurs(faults);
    const player = new Player(page);
    const movesAtWin = await playToFinish(player);
    const notice = page.locator('[data-notice="unexpected-error"]');
    const movesShown = async (): Promise<number> => Number(await page.locator('#rail-moves').textContent());
    await page.click('#rail-finish');
    await expect.poll(movesShown, { intervals: [20] }).toBeGreaterThan(MOVES_BEFORE_FINISH);
    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error('raised by the test');
      });
    });
    await expect(notice).toBeVisible();
    const stoppedAt = await movesShown();
    expect(stoppedAt).toBeLessThan(movesAtWin);
    await page.waitForTimeout(400);
    expect(await movesShown()).toBe(stoppedAt);
    await expect(page.locator('#rail-undo')).toBeEnabled();
    await page.click('#rail-undo');
    await expect(notice).toBeHidden();
    await page.click('#rail-finish');
    await expect(page.locator('#win-panel')).toBeVisible();
  });

  test('a rejected promise shows the notice too, and it can be closed', async ({ page, faults }) => {
    allowOurs(faults);
    const player = new Player(page);
    await player.openDeal(1);
    await page.evaluate(() => {
      setTimeout(() => void Promise.reject(new Error('raised by the test')));
    });
    const notice = page.locator('[data-notice="unexpected-error"]');
    await expect(notice).toBeVisible();
    await notice.getByRole('button', { name: 'Close' }).click();
    await expect(notice).toBeHidden();
    await player.turnStock();
    await player.expectShown();
  });
});
