import {
  legalMovesFrom,
  oneTapMove,
  sourceOf,
  suitOf,
  type CardId,
  type Move,
  type Optional,
  type Position,
  type Source,
} from '../core';
import type { BoardView } from './board-view';
import { contains, dropMove, placementAt, type BoardLayout, type Rect } from './layout';
import { DOUBLE_TAP_DISTANCE, DOUBLE_TAP_TIME, DRAG_THRESHOLD } from './tuning';

export interface PlayedTable {
  // None while the window is too small.
  layout(): Optional<BoardLayout>;
  position(): Position;
  // Returns whether the move was made.
  submit(move: Move): boolean;
}

interface CardTarget {
  readonly kind: 'card';
  readonly pressed: CardId;
  readonly source: Source;
  readonly run: readonly CardId[];
}

interface Press {
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly layout: BoardLayout;
  readonly target: CardTarget | { readonly kind: 'stock' };
  isDrag: boolean;
}

function rectOf(layout: BoardLayout, card: CardId): Rect {
  return layout.cards.find((placement) => placement.card === card)!.rect;
}

function runFrom(position: Position, source: Source, card: CardId): readonly CardId[] {
  return source.kind === 'column-run' ? position.columns[source.column]!.faceUp.slice(-source.count) : [card];
}

function originOf(layout: BoardLayout, { source, pressed }: CardTarget): Rect {
  switch (source.kind) {
    case 'column-run':
      return layout.columnZones[source.column]!;
    case 'foundation-top':
      return layout.foundations[source.suit]!;
    case 'waste-top':
      return rectOf(layout, pressed);
  }
}

// pre: the move carries a card, so it isn't 'turn-stock'
function zoneOf(layout: BoardLayout, move: Move, leading: CardId): Rect {
  if (move.kind === 'column-to-column') return layout.columnZones[move.to]!;
  if (move.kind === 'waste-to-column' || move.kind === 'foundation-to-column') return layout.columnZones[move.column]!;
  return layout.foundations[suitOf(leading)]!;
}

// Turns presses on the board into moves. Idle while #press is none.
export class PointerInput {
  readonly #board: HTMLElement;
  readonly #view: BoardView;
  readonly #table: PlayedTable;
  #press: Optional<Press>;
  // The release of the last tap that moved a card. A press close to it is the end of a double-click.
  #lastTap: Optional<{ readonly time: number; readonly x: number; readonly y: number }>;

  constructor(board: HTMLElement, view: BoardView, table: PlayedTable) {
    this.#board = board;
    this.#view = view;
    this.#table = table;
    board.addEventListener('pointerdown', (event) => this.#begin(event));
    board.addEventListener('pointermove', (event) => this.#follow(event));
    board.addEventListener('pointerup', (event) => this.#release(event));
    board.addEventListener('pointercancel', (event) => {
      if (event.pointerId === this.#press?.pointerId) this.interrupt();
    });
    board.addEventListener('lostpointercapture', (event) => {
      const isOurs = event.pointerId === this.#press?.pointerId;
      if (isOurs && !board.hasPointerCapture(event.pointerId)) this.interrupt();
    });
    board.addEventListener('mousedown', (event) => event.preventDefault());
    board.addEventListener('dragstart', (event) => event.preventDefault());
    board.addEventListener('contextmenu', (event) => {
      if (this.isActive) event.preventDefault();
    });
  }

  // True while a card or the stock is pressed or dragged.
  get isActive(): boolean {
    return this.#press !== undefined;
  }

  // post: idle; dragged cards glide back and no move is made
  interrupt(): void {
    const press = this.#end();
    if (press?.isDrag === true) this.#view.show(press.layout, 'slide');
  }

  #begin(event: PointerEvent): void {
    if (this.isActive || !event.isPrimary || event.button !== 0) return;
    const layout = this.#table.layout();
    const target = layout && this.#targetAt(layout, event);
    if (layout === undefined || target === undefined) return;
    if (target.kind === 'card' && this.#endsDoubleClick(event)) return;
    this.#board.setPointerCapture(event.pointerId);
    this.#press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, layout, target, isDrag: false };
  }

  #follow(event: PointerEvent): void {
    const press = this.#press;
    if (press === undefined || event.pointerId !== press.pointerId || press.target.kind === 'stock') return;
    const [dx, dy] = [event.clientX - press.x, event.clientY - press.y];
    if (!press.isDrag) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      press.isDrag = true;
      this.#view.lift(press.target.run);
    }
    this.#view.dragBy(dx, dy);
  }

  #release(event: PointerEvent): void {
    if (event.pointerId !== this.#press?.pointerId) return;
    const press = this.#end()!;
    if (press.target.kind === 'stock') {
      if (contains(press.layout.stock, event.clientX, event.clientY)) this.#table.submit({ kind: 'turn-stock' });
    } else if (press.isDrag) {
      this.#drop(press, press.target, event);
    } else {
      this.#tap(press.target, event);
    }
  }

  #tap({ source, pressed }: CardTarget, event: PointerEvent): void {
    if (source.kind === 'foundation-top') return;
    const move = oneTapMove(this.#table.position(), source);
    if (move === undefined) {
      this.#view.refuse(pressed);
    } else if (this.#table.submit(move)) {
      this.#lastTap = { time: event.timeStamp, x: event.clientX, y: event.clientY };
    }
  }

  #drop({ layout, x, y }: Press, target: CardTarget, event: PointerEvent): void {
    const leading = target.run[0]!;
    const rest = rectOf(layout, leading);
    const dropped = { ...rest, x: rest.x + event.clientX - x, y: rest.y + event.clientY - y };
    const candidates = legalMovesFrom(this.#table.position(), target.source).map((move) => ({
      move,
      zone: zoneOf(layout, move, leading),
    }));
    const move = dropMove(dropped, originOf(layout, target), candidates);
    if (move === undefined) this.#view.show(layout, 'slide');
    else this.#table.submit(move);
  }

  // Back to idle, with the capture released if the board still has it.
  #end(): Optional<Press> {
    const press = this.#press;
    this.#press = undefined;
    if (press !== undefined && this.#board.hasPointerCapture(press.pointerId)) {
      this.#board.releasePointerCapture(press.pointerId);
    }
    return press;
  }

  // The stock comes first: a card it has just turned may still be gliding away from it.
  #targetAt(layout: BoardLayout, { clientX, clientY }: PointerEvent): Optional<Press['target']> {
    if (contains(layout.stock, clientX, clientY)) return { kind: 'stock' };
    const pressed = placementAt(layout, clientX, clientY)?.card;
    const position = this.#table.position();
    const source = pressed === undefined ? undefined : sourceOf(position, pressed);
    if (pressed === undefined || source === undefined) return undefined;
    return { kind: 'card', pressed, source, run: runFrom(position, source, pressed) };
  }

  #endsDoubleClick(event: PointerEvent): boolean {
    const tap = this.#lastTap;
    if (tap === undefined || event.timeStamp - tap.time > DOUBLE_TAP_TIME) return false;
    return Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= DOUBLE_TAP_DISTANCE;
  }
}
