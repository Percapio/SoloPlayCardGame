import { DrawMode, type DealNumber, type Game, type Optional } from '../core';
import type { Milliseconds } from './clock';
import { parseDealNumber, randomDealNumber } from './deal-number';
import { elementOf } from './elements';
import { pointsText, timeText } from './stats-rail';

// Both dialogs start a game before they close, so a win panel that waits for the close is cancelled first.
export type StartGame = (dealNumber: DealNumber, drawMode: DrawMode) => void;

export class NewGameDialog {
  readonly #dialog = elementOf('new-game', HTMLDialogElement);
  readonly #drawOne = elementOf('draw-one', HTMLInputElement);
  readonly #drawThree = elementOf('draw-three', HTMLInputElement);
  readonly #randomDeal = elementOf('deal-random', HTMLInputElement);
  readonly #typedDeal = elementOf('deal-typed', HTMLInputElement);
  readonly #dealNumber = elementOf('deal-number', HTMLInputElement);
  readonly #start = elementOf('new-game-start', HTMLButtonElement);
  readonly #restart = elementOf('new-game-restart', HTMLButtonElement);
  #running: Optional<Game>;

  constructor(startGame: StartGame, onClose: () => void) {
    this.#dialog.addEventListener('close', onClose);
    for (const choice of [this.#randomDeal, this.#typedDeal]) {
      choice.addEventListener('change', () => this.#showWhetherValid());
    }
    this.#dealNumber.addEventListener('focus', () => {
      this.#typedDeal.checked = true;
      this.#showWhetherValid();
    });
    this.#dealNumber.addEventListener('input', () => this.#showWhetherValid());
    this.#dealNumber.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      // The dialog closes and focus returns to New game, which this same key would then press.
      event.preventDefault();
      this.#start.click();
    });
    this.#start.addEventListener('click', () => {
      const dealNumber = this.#chosenDeal();
      if (dealNumber === undefined) return;
      startGame(dealNumber, this.#drawThree.checked ? DrawMode.Three : DrawMode.One);
      this.#dialog.close();
    });
    this.#restart.addEventListener('click', () => {
      if (this.#running !== undefined) startGame(this.#running.dealNumber, this.#running.drawMode);
      this.#dialog.close();
    });
    elementOf('new-game-cancel', HTMLButtonElement).addEventListener('click', () => this.#dialog.close());
  }

  get isOpen(): boolean {
    return this.#dialog.open;
  }

  open(running: Game): void {
    this.#running = running;
    const drawsThree = running.drawMode === DrawMode.Three;
    this.#drawOne.checked = !drawsThree;
    this.#drawThree.checked = drawsThree;
    this.#randomDeal.checked = true;
    this.#dealNumber.value = '';
    this.#restart.textContent = `Restart this deal (draw ${drawsThree ? 'three' : 'one'})`;
    this.#showWhetherValid();
    this.#dialog.showModal();
  }

  #chosenDeal(): Optional<DealNumber> {
    return this.#typedDeal.checked ? parseDealNumber(this.#dealNumber.value) : randomDealNumber();
  }

  #showWhetherValid(): void {
    const isValid = !this.#typedDeal.checked || parseDealNumber(this.#dealNumber.value) !== undefined;
    this.#start.disabled = !isValid;
    this.#dealNumber.ariaInvalid = String(!isValid && this.#dealNumber.value !== '');
  }
}

export class WinPanel {
  readonly #dialog = elementOf('win-panel', HTMLDialogElement);
  readonly #time = elementOf('win-time', HTMLElement);
  readonly #moves = elementOf('win-moves', HTMLElement);
  readonly #points = elementOf('win-points', HTMLElement);
  #won: Optional<Game>;

  constructor(startGame: StartGame) {
    elementOf('win-random', HTMLButtonElement).addEventListener('click', () => {
      if (this.#won !== undefined) startGame(randomDealNumber(), this.#won.drawMode);
      this.#dialog.close();
    });
    elementOf('win-replay', HTMLButtonElement).addEventListener('click', () => {
      if (this.#won !== undefined) startGame(this.#won.dealNumber, this.#won.drawMode);
      this.#dialog.close();
    });
    elementOf('win-close', HTMLButtonElement).addEventListener('click', () => this.#dialog.close());
  }

  get isOpen(): boolean {
    return this.#dialog.open;
  }

  open(won: Game, elapsed: Milliseconds): void {
    this.#won = won;
    this.#time.textContent = timeText(elapsed);
    this.#moves.textContent = String(won.movesMade);
    this.#points.textContent = pointsText(won.position.score);
    this.#dialog.showModal();
  }
}
