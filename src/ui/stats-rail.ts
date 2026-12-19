import type { Milliseconds } from './clock';
import { elementOf } from './elements';
import type { Rect } from './layout';
import type { SessionView } from './session';
import { RAIL_TEXT } from './tuning';

// 4:12, and from one hour 1:02:33.
export function timeText(elapsed: Milliseconds): string {
  const seconds = Math.floor(elapsed / 1_000);
  const twoDigits = (count: number): string => String(count).padStart(2, '0');
  const [hours, minutes] = [Math.floor(seconds / 3_600), Math.floor(seconds / 60) % 60];
  const tail = `${hours > 0 ? twoDigits(minutes) : minutes}:${twoDigits(seconds % 60)}`;
  return hours > 0 ? `${hours}:${tail}` : tail;
}

export function pointsText(points: number): string {
  return points < 0 ? `−${-points}` : String(points);
}

export interface RailActions {
  undo(): void;
  newGame(): void;
  finish(): void;
}

// The eight rows under the waste: deal, draw mode, time, moves, points and three buttons.
export class StatsRail {
  readonly #rail = elementOf('rail', HTMLElement);
  readonly #deal = elementOf('rail-deal', HTMLElement);
  readonly #draw = elementOf('rail-draw', HTMLElement);
  readonly #time = elementOf('rail-time', HTMLElement);
  readonly #moves = elementOf('rail-moves', HTMLElement);
  readonly #points = elementOf('rail-points', HTMLElement);
  readonly #undo = elementOf('rail-undo', HTMLButtonElement);
  readonly #finish = elementOf('rail-finish', HTMLButtonElement);

  constructor(actions: RailActions) {
    this.#undo.addEventListener('click', () => actions.undo());
    this.#finish.addEventListener('click', () => actions.finish());
    elementOf('rail-new-game', HTMLButtonElement).addEventListener('click', () => actions.newGame());
  }

  place(stats: Rect, cardHeight: number): void {
    Object.assign(this.#rail.style, {
      left: `${stats.x}px`,
      top: `${stats.y}px`,
      width: `${stats.width}px`,
      height: `${stats.height}px`,
      fontSize: `${RAIL_TEXT * cardHeight}px`,
    });
  }

  show({ game, canUndo, canFinish }: SessionView): void {
    this.#deal.textContent = String(game.dealNumber);
    this.#draw.textContent = String(game.drawMode);
    this.#moves.textContent = String(game.movesMade);
    this.#points.textContent = pointsText(game.position.score);
    this.#undo.disabled = !canUndo;
    this.#finish.classList.toggle('not-offered', !canFinish);
  }

  showTime(elapsed: Milliseconds): void {
    this.#time.textContent = timeText(elapsed);
  }
}
