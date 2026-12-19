export type Notice = 'pictures-missing' | 'move-limit' | 'unexpected-error' | 'window-too-small';

const NOTICES: ReadonlyArray<{ readonly notice: Notice; readonly text: string; readonly closable: boolean }> = [
  {
    notice: 'pictures-missing',
    text: "Some card pictures didn't load. The cards still work. Reload the page to try again.",
    closable: true,
  },
  {
    notice: 'move-limit',
    text: 'This game has reached 10,000 moves. Undo a move or start a new game.',
    closable: false,
  },
  {
    notice: 'unexpected-error',
    text: 'Something went wrong. Undo your last move or start a new game.',
    closable: true,
  },
  {
    notice: 'window-too-small',
    text: 'This game needs a larger window, at least 1024 × 576.',
    closable: false,
  },
];

// The messages that can appear over the table. Each is either shown or hidden.
export class Notices {
  readonly #elements = new Map<Notice, HTMLElement>();

  constructor(place: HTMLElement) {
    for (const { notice, text, closable } of NOTICES) {
      const element = document.createElement('div');
      element.className = 'notice';
      element.dataset['notice'] = notice;
      element.role = 'alert';
      element.hidden = true;
      const message = document.createElement('p');
      message.textContent = text;
      element.append(message);
      if (closable) {
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = 'Close';
        close.addEventListener('click', () => this.hide(notice));
        element.append(close);
      }
      this.#elements.set(notice, element);
      place.append(element);
    }
  }

  show(notice: Notice): void {
    this.#elements.get(notice)!.hidden = false;
  }

  hide(notice: Notice): void {
    this.#elements.get(notice)!.hidden = true;
  }
}
