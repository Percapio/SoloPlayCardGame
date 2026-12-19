import { MAX_TICK_GAP } from './tuning';

// Fractions allowed.
export type Milliseconds = number;

// Counts playing time: the time during which it is both running and visible. "The current span" is the time
// since the last tick, or since counting began if that is later; at most MAX_TICK_GAP of it counts.
export class GameClock {
  readonly #now: () => Milliseconds;
  #running = false;
  #visible = true;
  #playingTime: Milliseconds = 0;
  #countedUpTo: Milliseconds = 0;

  constructor(now: () => Milliseconds) {
    this.#now = now;
  }

  // post: running. Counting begins now if visible; a clock that was already running is unchanged
  start(): void {
    if (this.#running) return;
    this.#running = true;
    this.#countedUpTo = this.#now();
  }

  // post: the current span is added, then counting ends
  stop(): void {
    this.tick();
    this.#running = false;
  }

  // post: not running, playing time zero
  reset(): void {
    this.#running = false;
    this.#playingTime = 0;
  }

  // post: false adds the current span, then pauses; true resumes counting from now, so no paused time is
  //       ever added. Repeating the same value changes nothing
  setVisible(visible: boolean): void {
    if (visible === this.#visible) return;
    this.tick();
    this.#visible = visible;
    this.#countedUpTo = this.#now();
  }

  // post: while running and visible, the current span is added; returns the whole playing time
  tick(): Milliseconds {
    if (this.#running && this.#visible) {
      const now = this.#now();
      this.#playingTime += Math.min(Math.max(0, now - this.#countedUpTo), MAX_TICK_GAP);
      this.#countedUpTo = now;
    }
    return this.#playingTime;
  }

  // post: returns the whole playing time as last added up; changes nothing
  elapsed(): Milliseconds {
    return this.#playingTime;
  }
}
