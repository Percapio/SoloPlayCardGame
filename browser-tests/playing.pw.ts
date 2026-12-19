import {
  DrawMode,
  legalMovesFrom,
  newGame,
  oneTapMove,
  sourceOf,
  type CardId,
  type Game,
  type Move,
} from '../src/core';
import { goldenGame } from '../tests/golden';
import { expect, test } from './fixture';
import { afterMove, cardMoved, codeOf, Player } from './player';

function tapMoveOf(game: Game, card: CardId): Move | undefined {
  const source = sourceOf(game.position, card);
  return source === undefined ? undefined : oneTapMove(game.position, source);
}

// The first deal for which `find` finds something.
function firstDeal<T>(find: (game: Game) => T | undefined): { game: Game; found: T } {
  for (let dealNumber = 1; dealNumber < 50_000; dealNumber++) {
    const game = newGame(dealNumber, DrawMode.One);
    const found = find(game);
    if (found !== undefined) return { game, found };
  }
  throw new Error('No deal fits');
}

const endCards = (game: Game): CardId[] => game.position.columns.map((column) => column.faceUp.at(-1)!);

for (const [test_id, dealNumber, moves, points] of [['B2', 13_202, 96, 670], ['B3', 1_359, 83, 685]] as const) {
  test(`${test_id} golden game ${dealNumber} is won by dragging`, async ({ page }) => {
    test.setTimeout(120_000);
    const record = goldenGame(dealNumber);
    const player = new Player(page);
    await player.openDeal(dealNumber, record.drawMode);
    await player.makeAll(record.moves.slice(0, 40));
    await player.expectShown();
    await player.makeAll(record.moves.slice(40));
    await expect(page.locator('#win-panel')).toBeVisible();
    await expect(page.locator('#win-moves')).toHaveText(String(moves));
    await expect(page.locator('#win-points')).toHaveText(String(points));
    await player.expectShown();
    await page.click('#win-close');
    await expect(page.locator('#rail-undo')).toBeDisabled();
    await page.keyboard.press('Control+z');
    await player.expectShown();
  });
}

test('B4 a tap moves a card, and a card with no place is refused', async ({ page }) => {
  const { game, found } = firstDeal((candidate) => {
    const cards = endCards(candidate);
    const moving = cards.find((card) => tapMoveOf(candidate, card)?.kind === 'column-to-column');
    const stuck = cards.find((card) => tapMoveOf(candidate, card) === undefined);
    return moving === undefined || stuck === undefined ? undefined : { moving, stuck };
  });
  const player = new Player(page);
  await player.openDeal(game.dealNumber);
  await player.tap(found.stuck);
  await expect(page.locator(`[data-card="${codeOf(found.stuck)}"]`)).toHaveClass(/refused/);
  await player.expectShown();
  await expect(page.locator('.refused')).toHaveCount(0);
  await player.tap(found.moving);
  player.game = afterMove(player.game, tapMoveOf(player.game, found.moving)!);
  await player.expectShown();
});

test('B4 a tap on a foundation card does nothing', async ({ page }) => {
  const record = goldenGame(13_202);
  const player = new Player(page);
  await player.openDeal(13_202);
  await player.makeAll(record.moves.slice(0, 20));
  const suit = player.game.position.foundations.findIndex((built) => built > 0);
  await player.tap(suit * 13 + player.game.position.foundations[suit]! - 1);
  await player.expectShown();
  await expect(page.locator('.refused')).toHaveCount(0);
});

test('B4 a double-click moves one card, and a later click moves the next', async ({ page }) => {
  const { game, found } = firstDeal((candidate) =>
    endCards(candidate).find((card, column) => {
      const move = tapMoveOf(candidate, card);
      if (move?.kind !== 'column-to-column') return false;
      const next = afterMove(candidate, move);
      const uncovered = next.position.columns[column]!.faceUp.at(-1);
      return uncovered !== undefined && tapMoveOf(next, uncovered)?.kind === 'column-to-column';
    }),
  );
  const player = new Player(page);
  await player.openDeal(game.dealNumber);
  const { x, y } = player.gripOf(found);
  await page.mouse.dblclick(x, y);
  player.game = afterMove(player.game, tapMoveOf(player.game, found)!);
  await player.expectShown();
  const source = game.position.columns.findIndex((column) => column.faceUp.includes(found));
  const uncovered = player.game.position.columns[source]!.faceUp.at(-1)!;
  await page.waitForTimeout(350);
  await page.mouse.click(x, y);
  player.game = afterMove(player.game, tapMoveOf(player.game, uncovered)!);
  await player.expectShown();
});

test('B4 a double-click on the stock turns it twice', async ({ page }) => {
  const player = new Player(page);
  await player.openDeal(1);
  const { x, y, width, height } = player.layout().stock;
  await page.mouse.dblclick(x + width / 2, y + height / 2);
  for (let turn = 0; turn < 2; turn++) player.game = afterMove(player.game, { kind: 'turn-stock' });
  await player.expectShown();
});

test.describe('B5 drags', () => {
  const { game: start, found } = firstDeal((game) => {
    for (const card of endCards(game)) {
      const moves = legalMovesFrom(game.position, sourceOf(game.position, card)!);
      const [move] = moves;
      if (moves.length !== 1 || move?.kind !== 'column-to-column') continue;
      const { from, to } = move;
      if (to < 2 || from === to - 1 || from === to - 2) continue;
      return { card, move, illegal: to - 1 };
    }
    return undefined;
  });

  test('a drop that fits nowhere makes no move', async ({ page }) => {
    const player = new Player(page);
    await player.openDeal(start.dealNumber);
    const { columnZones, stats } = player.layout();
    const rest = player.rectOf(found.card);
    const { from } = found.move;
    await player.drag(found.card, stats.x - rest.x, stats.y - rest.y);
    await player.expectShown();
    await player.drag(found.card, columnZones[found.illegal]!.x - columnZones[from]!.x, 60);
    await player.expectShown();
    await player.drag(found.card, 12, 200);
    await player.expectShown();
    await expect(page.locator('.gliding')).toHaveCount(0);
  });

  test('a drop across two columns goes to the legal one', async ({ page }) => {
    const player = new Player(page);
    await player.openDeal(start.dealNumber);
    const { columns } = player.layout();
    const { from, to } = found.move;
    const step = columns[1]!.x - columns[0]!.x;
    await player.drag(found.card, columns[to]!.x - columns[from]!.x - step * 0.6, 40);
    player.game = afterMove(player.game, found.move);
    await player.expectShown();
  });

  test('Escape, a lost window and the right button make no move', async ({ page }) => {
    const player = new Player(page);
    await player.openDeal(start.dealNumber);
    const { columns } = player.layout();
    const { from, to } = found.move;
    const dx = columns[to]!.x - columns[from]!.x;
    const card = page.locator(`[data-card="${codeOf(found.card)}"]`);

    await player.pickUp(found.card, dx, 20);
    await expect.poll(() => card.evaluate((element) => Number(element.style.zIndex))).toBeGreaterThan(1_000);
    await page.keyboard.press('Escape');
    await player.expectShown();
    await page.mouse.move(700, 600);
    await page.mouse.up();
    await player.expectShown();

    await player.pickUp(found.card, dx, 20);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    await player.expectShown();

    const { x, y } = player.gripOf(found.card);
    await page.mouse.move(x, y);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(x + dx, y + 20, { steps: 3 });
    await page.mouse.up({ button: 'right' });
    await page.keyboard.press('Escape');
    await player.expectShown();

    await player.make(found.move);
    await player.expectShown();
  });

  test('a foundation card can be dragged back for 15 points', async ({ page }) => {
    const record = goldenGame(13_202);
    let game = newGame(record.dealNumber, record.drawMode);
    let takeBack: Move | undefined;
    let played = 0;
    while (takeBack === undefined) {
      game = afterMove(game, record.moves[played++]!);
      takeBack = ([0, 1, 2, 3] as const)
        .filter((suit) => game.position.foundations[suit]! > 0)
        .flatMap((suit) => legalMovesFrom(game.position, { kind: 'foundation-top', suit }))[0];
    }
    const player = new Player(page);
    await player.openDeal(record.dealNumber, record.drawMode);
    await player.makeAll(record.moves.slice(0, played));
    const before = player.game.position.score;
    expect(cardMoved(player.game, takeBack)).toBeGreaterThanOrEqual(0);
    await player.make(takeBack);
    expect(player.game.position.score).toBe(before - 15);
    await player.expectShown();
  });
});

test('B6 undo by button and by keyboard, but not in a dialog or during a drag', async ({ page }) => {
  const record = goldenGame(13_202);
  const player = new Player(page);
  await player.openDeal(13_202);
  await expect(page.locator('#rail-undo')).toBeDisabled();
  await page.keyboard.press('Control+z');
  await player.expectShown();
  await player.makeAll(record.moves.slice(0, 6));
  const after = (count: number): Game => {
    const game = record.moves.slice(0, count).reduce(afterMove, newGame(13_202, DrawMode.One));
    return { ...game, movesMade: 6 };
  };
  await page.click('#rail-undo');
  player.game = after(5);
  await player.expectShown();
  await page.keyboard.press('Control+z');
  player.game = after(4);
  await player.expectShown();

  await page.click('#rail-new-game');
  await page.keyboard.press('Control+z');
  await page.click('#new-game-cancel');
  await player.expectShown();

  const card = endCards(player.game).find((candidate) => candidate !== undefined)!;
  await player.pickUp(card, 10, 150);
  await page.keyboard.press('Control+z');
  await page.mouse.up();
  await player.expectShown();
});

test('B8 the new game dialog', async ({ page }) => {
  const player = new Player(page);
  await player.openDeal(42, DrawMode.Three);
  await player.turnStock();
  const start = page.locator('#new-game-start');

  await page.click('#rail-new-game');
  await expect(page.locator('#draw-three')).toBeChecked();
  await expect(page.locator('#deal-random')).toBeChecked();
  await expect(start).toBeEnabled();
  await page.click('#deal-number');
  await expect(page.locator('#deal-typed')).toBeChecked();
  await expect(start).toBeDisabled();
  for (const invalid of ['0', '1000000000', '12a', '-3', ' ']) {
    await page.fill('#deal-number', invalid);
    await expect(start).toBeDisabled();
    await page.locator('#deal-number').press('Enter');
    await expect(page.locator('#new-game')).toBeVisible();
  }
  await page.fill('#deal-number', '999 999 999');
  await expect(start).toBeEnabled();
  await page.check('#draw-one');
  await page.click('#new-game-cancel');
  await player.expectShown();

  await page.click('#rail-new-game');
  await expect(page.locator('#deal-number')).toHaveValue('');
  await page.check('#draw-one');
  await expect(page.locator('#new-game-restart')).toHaveText('Restart this deal (draw three)');
  await page.click('#new-game-restart');
  player.game = newGame(42, DrawMode.Three);
  await player.expectShown();

  await page.click('#rail-new-game');
  await page.fill('#deal-number', '77');
  await page.check('#draw-one');
  await page.locator('#deal-number').press('Enter');
  player.game = newGame(77, DrawMode.One);
  await player.expectShown();
  await expect(page.locator('#new-game')).toBeHidden();

  await page.click('#rail-new-game');
  await page.click('#new-game-start');
  await expect(page.locator('#rail-deal')).not.toHaveText('77');
});
