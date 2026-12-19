import { PICTURE_TIMEOUT } from './tuning';

// Follows the card pictures while they load. They are settled once each has loaded or failed, or
// PICTURE_TIMEOUT has passed, and stay settled.
export class PictureWatch {
  readonly #pending: Set<HTMLImageElement>;
  readonly #failed = new Set<HTMLImageElement>();
  readonly #onChange: () => void;
  #timedOut = false;

  // pre:  no picture has reported yet
  // post: onChange runs whenever `settled` or `missing` may have changed
  constructor(pictures: readonly HTMLImageElement[], onChange: () => void) {
    this.#pending = new Set(pictures);
    this.#onChange = onChange;
    const timeout = setTimeout(() => {
      this.#timedOut = true;
      this.#onChange();
    }, PICTURE_TIMEOUT);
    for (const picture of pictures) {
      picture.addEventListener('load', () => this.#report(picture, true, timeout));
      picture.addEventListener('error', () => this.#report(picture, false, timeout));
    }
  }

  get settled(): boolean {
    return this.#timedOut || this.#pending.size === 0;
  }

  // True when the board shows without one of its pictures.
  get missing(): boolean {
    return this.settled && this.#pending.size + this.#failed.size > 0;
  }

  #report(picture: HTMLImageElement, loaded: boolean, timeout: ReturnType<typeof setTimeout>): void {
    this.#pending.delete(picture);
    if (loaded) this.#failed.delete(picture);
    else this.#failed.add(picture);
    picture.classList.toggle('missing', !loaded);
    if (this.#pending.size === 0) clearTimeout(timeout);
    this.#onChange();
  }
}
