import { isLegal, positionAfter, type DrawMode, type Move } from './moves';
import { COLUMN_COUNT, dealPosition, isWon, type Position } from './position';
import { refused, success, type Optional, type Result } from './result';
import type { DealNumber } from './shuffle';

// The most moves in effect in one game.
export const MAX_MOVES = 10_000;

// `position` always equals the deal followed by `moves`. `movesMade` also counts undone moves.
export interface Game {
  readonly dealNumber: DealNumber;
  readonly drawMode: DrawMode;
  readonly moves: readonly Move[];
  readonly movesMade: number;
  readonly position: Position;
}

export type MoveRefusal = 'game-is-won' | 'move-limit' | 'illegal-move';
export type UndoRefusal = 'game-is-won' | 'nothing-to-undo';

// Starts a game with no moves.
// pre: dealNumber in range
export function newGame(dealNumber: DealNumber, drawMode: DrawMode): Game {
  return { dealNumber, drawMode, moves: [], movesMade: 0, position: dealPosition(dealNumber) };
}

// Makes one move. Accepts any value of type Move, including one from a damaged save whose fields hold
// fractions or text.
// post: on success `moves` and `movesMade` grow by one and the position changes; on failure the game is
//       unchanged. Refusals are checked in the order of MoveRefusal.
export function play(game: Game, move: Move): Result<Game, MoveRefusal> {
  if (isWon(game.position)) return refused('game-is-won');
  if (game.moves.length >= MAX_MOVES) return refused('move-limit');
  if (!isLegal(game.position, move)) return refused('illegal-move');
  return success({
    ...game,
    moves: [...game.moves, move],
    movesMade: game.movesMade + 1,
    position: positionAfter(game.position, move, game.drawMode),
  });
}

// Takes back the last move by replaying the others from the deal.
// post: on success the position, score included, is the one before that move, and `movesMade` is
//       unchanged; on failure the game is unchanged
export function undo(game: Game): Result<Game, UndoRefusal> {
  if (isWon(game.position)) return refused('game-is-won');
  if (game.moves.length === 0) return refused('nothing-to-undo');
  const moves = game.moves.slice(0, -1);
  const position = moves.reduce(
    (reached, move) => positionAfter(reached, move, game.drawMode),
    dealPosition(game.dealNumber),
  );
  return success({ ...game, moves, position });
}

function raisingMove(position: Position): Optional<Move> {
  for (let column = 0; column < COLUMN_COUNT; column++) {
    const move: Move = { kind: 'column-to-foundation', column };
    if (isLegal(position, move)) return move;
  }
  const fromWaste: Move = { kind: 'waste-to-foundation' };
  return isLegal(position, fromWaste) ? fromWaste : undefined;
}

// Plans a sure win that uses only foundation moves and stock turns.
// post: the whole list of moves that wins, or an empty list when the game is won, a column has a face-down
//       card, or this strategy doesn't reach a win; at most 700 moves
export function finishingMoves(position: Position, drawMode: DrawMode): readonly Move[] {
  const hasFaceDownCard = position.columns.some((column) => column.faceDown.length > 0);
  if (isWon(position) || hasFaceDownCard) return [];
  const plan: Move[] = [];
  let reached = position;
  let idleTurns = 0;
  while (!isWon(reached)) {
    let next = raisingMove(reached);
    if (next !== undefined) {
      idleTurns = 0;
    } else {
      const undealt = reached.stock.length + reached.waste.length;
      idleTurns += 1;
      if (undealt === 0 || idleTurns > 2 * (Math.ceil(undealt / drawMode) + 1)) return [];
      next = { kind: 'turn-stock' };
    }
    plan.push(next);
    reached = positionAfter(reached, next, drawMode);
  }
  return plan;
}
