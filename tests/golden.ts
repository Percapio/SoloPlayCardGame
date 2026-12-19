import { readFileSync } from 'node:fs';
import type { DrawMode, Game, Move, Position } from '../src/core';
import { newGame, play } from '../src/core';

export interface GoldenGame {
  readonly dealNumber: number;
  readonly drawMode: DrawMode;
  readonly score: number;
  readonly won: boolean;
  readonly moves: readonly Move[];
  readonly end: Position;
}

export interface GoldenFinish {
  readonly dealNumber: number;
  readonly drawMode: DrawMode;
  readonly offered: boolean;
  readonly moves: readonly Move[];
  readonly finish: readonly Move[];
}

export const GOLDEN_PATH = 'tests/fixtures/golden-games.json';

export const golden = JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) as {
  readonly deals: Readonly<Record<string, string>>;
  readonly games: readonly GoldenGame[];
  readonly finishes: readonly GoldenFinish[];
};

export function goldenGame(dealNumber: number): GoldenGame {
  const game = golden.games.find((candidate) => candidate.dealNumber === dealNumber);
  if (game === undefined) throw new Error(`no golden game for deal ${dealNumber}`);
  return game;
}

export function playAll(game: Game, moves: readonly Move[]): Game {
  return moves.reduce((reached, move, at) => {
    const played = play(reached, move);
    if (!played.ok) throw new Error(`move ${at} refused: ${played.refusal}`);
    return played.value;
  }, game);
}

export function gameAfter(record: { dealNumber: number; drawMode: DrawMode; moves: readonly Move[] }, count?: number): Game {
  return playAll(newGame(record.dealNumber, record.drawMode), record.moves.slice(0, count));
}
