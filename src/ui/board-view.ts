import { COLUMN_COUNT, DECK_SIZE, isRed, rankOf, suitOf, SUITS, type CardId, type Optional } from '../core';
import type { BoardLayout, CardPlacement, Rect } from './layout';
import { GLIDE_LIMIT, RAISE, REFUSE_TIME, SLIDE } from './tuning';

export type Motion = 'slide' | 'none';

const RANK_CODES = 'A23456789TJQK';
const SUIT_CODES = 'SHDC';
const SUIT_SIGNS = '♠♥♦♣';
const RANK_NAMES = [
  'Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King',
];
const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
const PICTURES = `${import.meta.env.BASE_URL}cards/`;

interface CardElement {
  readonly element: HTMLElement;
  readonly name: string;
  depth: number;
  transform: string;
  restingAt: Optional<Rect>;
  glideTimer: Optional<ReturnType<typeof setTimeout>>;
  refuseTimer: Optional<ReturnType<typeof setTimeout>>;
}

function pictureOf(fileName: string, className: string): HTMLImageElement {
  const picture = document.createElement('img');
  picture.src = `${PICTURES}${fileName}`;
  picture.alt = '';
  picture.draggable = false;
  picture.className = className;
  return picture;
}

function positioned(x: number, y: number): string {
  return `translate(${x}px, ${y}px)`;
}

// Owns the 52 card elements and the empty-pile outlines. Draws exactly what a BoardLayout says.
export class BoardView {
  readonly pictures: readonly HTMLImageElement[];
  readonly #board: HTMLElement;
  readonly #cards: readonly CardElement[];
  readonly #outlines: readonly HTMLElement[];
  readonly #reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  #lifted: readonly CardElement[] = [];

  constructor(board: HTMLElement) {
    this.#board = board;
    board.style.setProperty('--slide', `${SLIDE}ms`);
    board.style.setProperty('--refuse', `${REFUSE_TIME}ms`);
    const pictures: HTMLImageElement[] = [];
    this.#outlines = this.#createOutlines();
    this.#cards = Array.from({ length: DECK_SIZE }, (_, card) => this.#createCard(card, pictures));
    this.pictures = pictures;
    board.append(...this.#outlines, ...this.#cards.map((card) => card.element));
  }

  // post: every card is at its placement. With 'slide', each card drawn anywhere else glides there,
  //       including a dragged card whose placement hasn't changed; with 'none', all are there at once
  show(layout: BoardLayout, motion: Motion): void {
    const slides = motion === 'slide' && !this.#reducedMotion.matches;
    this.#lifted = [];
    this.#board.classList.remove('dragging');
    this.#board.style.setProperty('--card-height', `${layout.cardHeight}px`);
    const piles = [layout.stock, layout.waste, ...layout.columns, ...layout.foundations];
    piles.forEach((pile, at) => {
      this.#outlines[at]!.style.transform = positioned(pile.x, pile.y);
    });
    for (const placement of layout.cards) this.#showCard(placement, slides);
  }

  // post: these cards are on top and follow dragBy until the next show
  lift(cards: readonly CardId[]): void {
    this.#lifted = cards.map((card) => this.#cards[card]!);
    this.#board.classList.add('dragging');
    for (const card of this.#lifted) {
      this.#endGlide(card);
      card.element.style.zIndex = String(card.depth + RAISE);
    }
  }

  dragBy(dx: number, dy: number): void {
    for (const card of this.#lifted) {
      if (card.restingAt !== undefined) this.#moveTo(card, card.restingAt.x + dx, card.restingAt.y + dy);
    }
  }

  // post: the card shakes once; nothing else changes
  refuse(card: CardId): void {
    const refusedCard = this.#cards[card]!;
    const { classList } = refusedCard.element;
    clearTimeout(refusedCard.refuseTimer);
    classList.remove('refused');
    void refusedCard.element.offsetWidth;
    classList.add('refused');
    refusedCard.refuseTimer = setTimeout(() => classList.remove('refused'), REFUSE_TIME);
  }

  #showCard({ card, rect, faceUp, depth }: CardPlacement, slides: boolean): void {
    const shown = this.#cards[card]!;
    const moves = shown.transform !== positioned(rect.x, rect.y);
    shown.depth = depth;
    shown.restingAt = rect;
    if (!slides) this.#endGlide(shown);
    else if (moves) this.#startGlide(shown);
    shown.element.style.zIndex = String(shown.glideTimer === undefined ? depth : depth + RAISE);
    shown.element.classList.toggle('face-up', faceUp);
    shown.element.ariaLabel = faceUp ? shown.name : 'Face-down card';
    this.#moveTo(shown, rect.x, rect.y);
  }

  #moveTo(card: CardElement, x: number, y: number): void {
    card.transform = positioned(x, y);
    card.element.style.transform = card.transform;
  }

  // The timer alone ends a glide: a replaced glide's transition events arrive after the new one has begun.
  #startGlide(card: CardElement): void {
    clearTimeout(card.glideTimer);
    card.element.classList.add('gliding');
    card.glideTimer = setTimeout(() => {
      this.#endGlide(card);
      card.element.style.zIndex = String(card.depth);
    }, GLIDE_LIMIT);
  }

  #endGlide(card: CardElement): void {
    clearTimeout(card.glideTimer);
    card.glideTimer = undefined;
    card.element.classList.remove('gliding');
  }

  #createCard(card: CardId, pictures: HTMLImageElement[]): CardElement {
    const [rank, suit] = [rankOf(card), suitOf(card)];
    const element = document.createElement('div');
    element.className = isRed(card) ? 'card red' : 'card';
    element.role = 'img';
    element.dataset['card'] = `${RANK_CODES[rank]}${SUIT_CODES[suit]}`;
    const text = document.createElement('span');
    text.className = 'name';
    text.textContent = `${rank === 9 ? '10' : RANK_CODES[rank]}${SUIT_SIGNS[suit]}`;
    const face = pictureOf(`${RANK_CODES[rank]}${SUIT_CODES[suit]}.svg`, 'face');
    const back = document.createElement('div');
    back.className = 'back';
    const backPicture = pictureOf('back.svg', 'back-picture');
    back.append(backPicture);
    element.append(text, face, back);
    pictures.push(face, backPicture);
    return {
      element,
      name: `${RANK_NAMES[rank]} of ${SUIT_NAMES[suit]}`,
      depth: 0,
      transform: '',
      restingAt: undefined,
      glideTimer: undefined,
      refuseTimer: undefined,
    };
  }

  // Stock, waste, columns, then foundations, the order in which show places them.
  #createOutlines(): readonly HTMLElement[] {
    const plain = 2 + COLUMN_COUNT;
    return Array.from({ length: plain + SUITS.length }, (_, at) => {
      const outline = document.createElement('div');
      outline.className = 'outline';
      outline.ariaHidden = 'true';
      outline.textContent = at < plain ? '' : SUIT_SIGNS[at - plain]!;
      return outline;
    });
  }
}
