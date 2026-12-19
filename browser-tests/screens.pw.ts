import { DrawMode } from '../src/core';
import { goldenGame } from '../tests/golden';
import { expect, test } from './fixture';
import { Player } from './player';

const FOLDER = 'reports/playable-board/screens';

for (const [width, height] of [[1024, 576], [1440, 810], [1920, 950]] as const) {
  test(`AC4 screenshots at ${width}×${height}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'edge', 'AC4 is taken in Edge');
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    const player = new Player(page);
    const capture = async (name: string): Promise<void> => {
      await expect(page.locator('.gliding')).toHaveCount(0);
      await page.mouse.move(1, height - 1);
      await page.screenshot({ path: `${FOLDER}/${name}-${width}x${height}.png` });
    };

    await player.openDeal(999_999_999);
    await capture('1-new-deal');

    const drawThree = goldenGame(1_359);
    await player.start(drawThree.dealNumber, DrawMode.Three);
    await player.makeAll(drawThree.moves.slice(0, 40));
    await player.expectShown();
    await capture('2-mid-game');

    await page.click('#rail-new-game');
    await capture('4-new-game-dialog');
    await page.click('#new-game-cancel');

    const drawOne = goldenGame(13_202);
    await player.start(drawOne.dealNumber, DrawMode.One);
    await player.makeAll(drawOne.moves.slice(0, 70));
    await expect(page.locator('#rail-finish')).toBeVisible();
    await capture('3-finish-offered');

    await page.click('#rail-finish');
    await expect(page.locator('#win-panel')).toBeVisible();
    await capture('5-win-panel');
  });
}
