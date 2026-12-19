import {
  DrawMode,
  refused,
  success,
  type CardId,
  type Move,
  type Optional,
  type Position,
  type Result,
} from '../core';
import {
  CARD_ASPECT,
  COLUMN_GAP,
  EDGE_X,
  EDGE_Y,
  FAN_DOWN,
  FAN_UP,
  MAX_CARD_HEIGHT,
  MIN_CARD_HEIGHT,
  MIN_OVERLAP,
  PILE_GAP,
  RAIL_GAP,
  STATS_GAP,
  STATS_OVERHANG,
} from './tuning';

export interface Size {
  readonly width: number;
  readonly height: number;
}

// In window coordinates.
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CardPlacement {
  readonly card: CardId;
  readonly rect: Rect;
  readonly faceUp: boolean;
  readonly depth: number;
}

export interface BoardLayout {
  readonly cardHeight: number;
  // From the lowest depth to the highest.
  readonly cards: readonly CardPlacement[];
  readonly stock: Rect;
  readonly waste: Rect;
  readonly columns: readonly Rect[];
  readonly foundations: readonly Rect[];
  readonly columnZones: readonly Rect[];
  readonly stats: Rect;
}

export interface DropCandidate {
  readonly move: Move;
  readonly zone: Rect;
}

export type LayoutRefusal = 'window-too-small';

const RAIL_HEIGHT = 4 + 3 * PILE_GAP + 2 * EDGE_Y;
const COLUMNS_WIDTH = 7 + 6 * COLUMN_GAP;
const BOARD_WIDTH = (2 * EDGE_X + 2 + 2 * RAIL_GAP + COLUMNS_WIDTH) * CARD_ASPECT;
const WASTE_TOP = EDGE_Y + 1 + PILE_GAP;
const STATS_TOP = WASTE_TOP + 1 + 2 * FAN_UP + STATS_GAP;

// Places every card and pile. Pure arithmetic; touches no page element.
// pre:  window sides > 0; the position keeps its invariants
// post: 52 placements, all inside the window; fails when the card height would be under MIN_CARD_HEIGHT
export function boardLayout(
  window: Size,
  position: Position,
  drawMode: DrawMode,
): Result<BoardLayout, LayoutRefusal> {
  const cardHeight = Math.min(window.height / RAIL_HEIGHT, window.width / BOARD_WIDTH, MAX_CARD_HEIGHT);
  if (cardHeight < MIN_CARD_HEIGHT) return refused('window-too-small');
  const cardWidth = cardHeight * CARD_ASPECT;
  const left = (window.width - BOARD_WIDTH * cardHeight) / 2;
  const cardRect = (cardWidths: number, cardHeights: number): Rect => ({
    x: left + cardWidths * cardWidth,
    y: cardHeights * cardHeight,
    width: cardWidth,
    height: cardHeight,
  });

  const stock = cardRect(EDGE_X, EDGE_Y);
  const waste = cardRect(EDGE_X, WASTE_TOP);
  const firstColumn = EDGE_X + 1 + RAIL_GAP;
  const columns = position.columns.map((_, column) => cardRect(firstColumn + column * (1 + COLUMN_GAP), EDGE_Y));
  const foundations = position.foundations.map((_, suit) =>
    cardRect(firstColumn + COLUMNS_WIDTH + RAIL_GAP, EDGE_Y + suit * (1 + PILE_GAP)),
  );
  const stats: Rect = {
    x: left + (EDGE_X - STATS_OVERHANG) * cardWidth,
    y: STATS_TOP * cardHeight,
    width: (1 + 2 * STATS_OVERHANG) * cardWidth,
    height: (RAIL_HEIGHT - EDGE_Y - STATS_TOP) * cardHeight,
  };

  const cards: CardPlacement[] = [];
  const put = (card: CardId, pile: Rect, cardHeightsDown: number, faceUp: boolean): void => {
    const rect = { ...pile, y: pile.y + cardHeightsDown * cardHeight };
    cards.push({ card, rect, faceUp, depth: cards.length });
  };
  position.stock.forEach((card) => put(card, stock, 0, false));
  const fanned = drawMode === DrawMode.Three ? 3 : 1;
  const firstFanned = Math.max(0, position.waste.length - fanned);
  position.waste.forEach((card, at) => put(card, waste, Math.max(0, at - firstFanned) * FAN_UP, true));
  position.foundations.forEach((built, suit) => {
    for (let rank = 0; rank < built; rank++) put(suit * 13 + rank, foundations[suit]!, 0, true);
  });
  position.columns.forEach(({ faceDown, faceUp }, column) => {
    const pile = columns[column]!;
    faceDown.forEach((card, at) => put(card, pile, at * FAN_DOWN, false));
    faceUp.forEach((card, at) => put(card, pile, faceDown.length * FAN_DOWN + at * FAN_UP, true));
  });

  const columnZones = columns.map((pile) => ({
    x: pile.x - (COLUMN_GAP / 2) * cardWidth,
    y: pile.y,
    width: (1 + COLUMN_GAP) * cardWidth,
    height: window.height - pile.y,
  }));
  return success({ cardHeight, cards, stock, waste, columns, foundations, columnZones, stats });
}

export function contains(rect: Rect, x: number, y: number): boolean {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}

// The card on top at a point, by where cards belong and not by where a glide has them.
export function placementAt(layout: BoardLayout, x: number, y: number): Optional<CardPlacement> {
  return [...layout.cards].reverse().find((placement) => contains(placement.rect, x, y));
}

function overlapArea(one: Rect, other: Rect): number {
  const width = Math.min(one.x + one.width, other.x + other.width) - Math.max(one.x, other.x);
  const height = Math.min(one.y + one.height, other.y + other.height) - Math.max(one.y, other.y);
  return Math.max(0, width) * Math.max(0, height);
}

// Chooses where a dragged run lands.
// pre:  origin is the column's zone for a run from a column, the foundation's rectangle for its top card,
//       and the card's own placement for the last waste card
// post: the move whose zone covers most of the leading card, if that is at least MIN_OVERLAP of the card
//       and more than origin covers; the earlier candidate wins a tie; otherwise none
export function dropMove(
  leadingCard: Rect,
  origin: Rect,
  candidates: readonly DropCandidate[],
): Optional<Move> {
  const enough = MIN_OVERLAP * leadingCard.width * leadingCard.height;
  const onOrigin = overlapArea(leadingCard, origin);
  let best: { move: Move; area: number } | undefined;
  for (const { move, zone } of candidates) {
    const area = overlapArea(leadingCard, zone);
    if (area >= enough && area > onOrigin && (best === undefined || area > best.area)) best = { move, area };
  }
  return best?.move;
}
