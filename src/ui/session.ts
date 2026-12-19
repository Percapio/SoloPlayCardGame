import {
  finishingMoves,
  isWon,
  MAX_MOVES,
  newGame,
  play,
  refused,
  success,
  undo,
  type DealNumber,
  type DrawMode,
  type Game,
  type Move,
  type MoveRefusal,
  type Optional,
  type Result,
  type UndoRefusal,
} from '../core';
import type { GameClock } from './clock';
import { FINISH_RAISE, FINISH_TURN } from './tuning';

export type Phase = 'playing' | 'finishing' | 'won';
export type SessionChange = 'new-game' | 'move' | 'undo' | 'finish';
export type SessionRefusal = MoveRefusal | UndoRefusal | 'not-playing' | 'finish-not-offered';
export type SessionListener = (view: SessionView, change: SessionChange) => void;

export interface SessionView {
  readonly game: Game;
  readonly phase: Phase;
  readonly canUndo: boolean;
  readonly canFinish: boolean;
}

const DONE = success(undefined);

// The only holder of the current game.
export class GameSession {
  readonly #clock: GameClock;
  readonly #listeners: SessionListener[] = [];
  #game: Game;
  #phase: Phase = 'playing';
  // The moves Finish would play; empty when it isn't offered.
  #offered: readonly Move[] = [];
  // The finish under way, and the timer of its next move.
  #finishing: Optional<readonly Move[]>;
  #timer: Optional<ReturnType<typeof setTimeout>>;

  constructor(clock: GameClock, dealNumber: DealNumber, drawMode: DrawMode) {
    this.#clock = clock;
    this.#game = newGame(dealNumber, drawMode);
  }

  // Begins a game and abandons the current one.
  // pre:  dealNumber in range
  // post: the finishing timer is cleared first; phase 'playing'; clock at zero, not running
  start(dealNumber: DealNumber, drawMode: DrawMode): void {
    this.#endFinish();
    this.#phase = 'playing';
    this.#clock.reset();
    this.#hold(newGame(dealNumber, drawMode));
    this.#notify('new-game');
  }

  // Makes one move for the player.
  // post: on success the clock is running, or stopped if the move won; on failure nothing changes
  submit(move: Move): Result<undefined, SessionRefusal> {
    if (this.#phase !== 'playing') return refused('not-playing');
    const played = play(this.#game, move);
    if (!played.ok) return played;
    this.#advance(played.value);
    return DONE;
  }

  undo(): Result<undefined, SessionRefusal> {
    if (this.#phase !== 'playing') return refused('not-playing');
    const undone = undo(this.#game);
    if (!undone.ok) return undone;
    this.#hold(undone.value);
    this.#notify('undo');
    return DONE;
  }

  // Plays the finishing moves one by one on a timer.
  // post: phase 'finishing' until the last move, then 'won'
  finish(): Result<undefined, SessionRefusal> {
    if (this.#phase !== 'playing') return refused('not-playing');
    if (this.#offered.length === 0) return refused('finish-not-offered');
    const moves = this.#offered;
    this.#phase = 'finishing';
    this.#finishing = moves;
    this.#notify('finish');
    this.#scheduleFinishingMove(moves, 0);
    return DONE;
  }

  // Ends a finish after an unexpected error.
  // post: in 'finishing' the timer is cleared and the phase is 'playing'; in any other phase nothing
  //       changes. No listener runs: the caller redraws.
  stopFinishing(): void {
    this.#endFinish();
    if (this.#phase !== 'finishing') return;
    this.#phase = 'playing';
    this.#hold(this.#game);
  }

  view(): SessionView {
    const playing = this.#phase === 'playing';
    return {
      game: this.#game,
      phase: this.#phase,
      canUndo: playing && this.#game.moves.length > 0,
      canFinish: playing && this.#offered.length > 0,
    };
  }

  // post: the listener runs exactly once after each successful start, submit, undo, finish and finishing
  //       move, when that change is complete. A move that also wins is one change. A finishing move is
  //       reported as 'move', and 'finish' is the press of the button itself.
  onChange(listener: SessionListener): void {
    this.#listeners.push(listener);
  }

  #advance(game: Game): void {
    this.#clock.start();
    if (isWon(game.position)) {
      this.#clock.stop();
      this.#phase = 'won';
    }
    this.#hold(game);
    this.#notify('move');
  }

  #hold(game: Game): void {
    this.#game = game;
    const moves = this.#phase === 'playing' ? finishingMoves(game.position, game.drawMode) : [];
    this.#offered = game.moves.length + moves.length <= MAX_MOVES ? moves : [];
  }

  #notify(change: SessionChange): void {
    const view = this.view();
    for (const listener of this.#listeners) listener(view, change);
  }

  #endFinish(): void {
    clearTimeout(this.#timer);
    this.#finishing = undefined;
  }

  // A listener may have started another game or stopped the finish, so `moves` must still be under way.
  #scheduleFinishingMove(moves: readonly Move[], at: number): void {
    const move = moves[at];
    if (move === undefined || this.#finishing !== moves) return;
    this.#timer = setTimeout(
      () => {
        const played = play(this.#game, move);
        if (!played.ok) throw new Error(`Finishing move ${at} was refused: ${played.refusal}`);
        this.#advance(played.value);
        this.#scheduleFinishingMove(moves, at + 1);
      },
      move.kind === 'turn-stock' ? FINISH_TURN : FINISH_RAISE,
    );
  }
}
