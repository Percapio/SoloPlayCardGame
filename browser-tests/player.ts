import type { Page } from '@playwright/test';
import {
  DrawMode,
  newGame,
  play,
  rankOf,
  suitOf,
  type CardId,
  type Game,
  type Move,
} from '../src/core';
import { boardLayout, type BoardLayout, type Rect } from '../src/ui/layout';
import { expect } from './fixture';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export function codeOf(card: CardId): string {
  return `${'A23456789TJQK'[rankOf(card)]}${'SHDC'[suitOf(card)]}`;
}

// The card a move picks up: the leading card of a run.
export function cardMoved(game: Game, move: Move): CardId {
  const { waste, columns, foundations } = game.position;
  switch (move.kind) {
    case 'turn-stock':
      throw new Error('Turning the stock picks no card up');
    case 'waste-to-foundation':
    case 'waste-to-column':
      return waste.at(-1)!;
    case 'column-to-foundation':
      return columns[move.column]!.faceUp.at(-1)!;
    case 'column-to-column':
      return columns[move.from]!.faceUp.at(-move.count)!;
    case 'foundation-to-column':
      return move.suit * 13 + foundations[move.suit]! - 1;
  }
}

export function afterMove(game: Game, move: Move): Game {
  const played = play(game, move);
  if (!played.ok) throw new Error(`${JSON.stringify(move)} was refused: ${played.refusal}`);
  return played.value;
}

// Plays with the real mouse while following the game in src/core, which says what the page must show.
export class Player {
  readonly page: Page;
  game: Game = newGame(1, DrawMode.One);

  constructor(page: Page) {
    this.page = page;
  }

  async open(): Promise<void> {
    await this.page.goto('/');
    await expect(this.page.locator('#board')).toBeVisible();
  }

  async start(dealNumber: number, drawMode: DrawMode = DrawMode.One): Promise<void> {
    await this.page.click('#rail-new-game');
    await this.page.check(drawMode === DrawMode.Three ? '#draw-three' : '#draw-one');
    await this.page.fill('#deal-number', String(dealNumber));
    await this.page.click('#new-game-start');
    this.game = newGame(dealNumber, drawMode);
    await expect(this.page.locator('#new-game')).toBeHidden();
    await expect(this.page.locator('#rail-deal')).toHaveText(String(dealNumber));
  }

  async openDeal(dealNumber: number, drawMode: DrawMode = DrawMode.One): Promise<void> {
    await this.open();
    await this.start(dealNumber, drawMode);
  }

  layout(game: Game = this.game): BoardLayout {
    const placed = boardLayout(this.page.viewportSize()!, game.position, game.drawMode);
    if (!placed.ok) throw new Error(placed.refusal);
    return placed.value;
  }

  rectOf(card: CardId, game: Game = this.game): Rect {
    return this.layout(game).cards.find((placement) => placement.card === card)!.rect;
  }

  // A point on the strip of a card that stays visible under the next one.
  gripOf(card: CardId): Point {
    const rect = this.rectOf(card);
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height * 0.08 };
  }

  async turnStock(): Promise<void> {
    const { x, y, width, height } = this.layout().stock;
    await this.page.mouse.click(x + width / 2, y + height / 2);
    this.game = afterMove(this.game, { kind: 'turn-stock' });
  }

  // Presses a card and drags it without letting go.
  async pickUp(card: CardId, dx: number, dy: number): Promise<void> {
    const { x, y } = this.gripOf(card);
    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    await this.page.mouse.move(x + dx / 2, y + dy / 2);
    await this.page.mouse.move(x + dx, y + dy);
  }

  async drag(card: CardId, dx: number, dy: number): Promise<void> {
    await this.pickUp(card, dx, dy);
    await this.page.mouse.up();
  }

  async make(move: Move): Promise<void> {
    if (move.kind === 'turn-stock') return this.turnStock();
    const next = afterMove(this.game, move);
    const card = cardMoved(this.game, move);
    const [from, to] = [this.rectOf(card), this.rectOf(card, next)];
    await this.drag(card, to.x - from.x, to.y - from.y);
    this.game = next;
  }

  async makeAll(moves: readonly Move[]): Promise<void> {
    for (const move of moves) await this.make(move);
  }

  async tap(card: CardId): Promise<void> {
    const { x, y } = this.gripOf(card);
    await this.page.mouse.click(x, y);
  }

  // Every card is face up or down and in place as the game in src/core says, and so is the rail.
  async expectShown(): Promise<void> {
    const { cards } = this.layout();
    const expected = cards.map(({ card, rect, faceUp }) => `${codeOf(card)} ${faceUp ? 'up' : 'down'} ${rect.x.toFixed(1)} ${rect.y.toFixed(1)}`);
    await expect
      .poll(() =>
        this.page.$$eval('.card', (elements) =>
          elements
            .map((element) => ({ element, depth: Number((element as HTMLElement).style.zIndex) }))
            .sort((one, other) => one.depth - other.depth)
            .map(({ element }) => {
              const { e, f } = new DOMMatrix(getComputedStyle(element).transform);
              const side = element.classList.contains('face-up') ? 'up' : 'down';
              return `${(element as HTMLElement).dataset['card']} ${side} ${e.toFixed(1)} ${f.toFixed(1)}`;
            }),
        ),
      )
      .toEqual(expected);
    await expect(this.page.locator('#rail-deal')).toHaveText(String(this.game.dealNumber));
    await expect(this.page.locator('#rail-draw')).toHaveText(String(this.game.drawMode));
    await expect(this.page.locator('#rail-moves')).toHaveText(String(this.game.movesMade));
    await expect(this.page.locator('#rail-points')).toHaveText(String(this.game.position.score).replace('-', '−'));
  }
}
