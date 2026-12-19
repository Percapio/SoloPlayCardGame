import { describe, expect, it } from 'vitest';
import {
  DrawMode,
  finishingMoves,
  isRed,
  isWon,
  legalMovesFrom,
  MAX_MOVES,
  newGame,
  play,
  rankOf,
  sourceOf,
  undo,
  type Game,
  type Move,
  type Position,
} from '../../src/core';
import { gameAfter, golden, goldenGame, playAll } from '../golden';

const TURN_STOCK: Move = { kind: 'turn-stock' };

function cardsOf(position: Position): number[] {
  return [
    ...position.stock,
    ...position.waste,
    ...position.columns.flatMap((column) => [...column.faceDown, ...column.faceUp]),
    ...position.foundations.flatMap((built, suit) => Array.from({ length: built }, (_, rank) => suit * 13 + rank)),
  ];
}

function brokenInvariant(position: Position): string | undefined {
  const cards = cardsOf(position);
  if (cards.length !== 52 || new Set(cards).size !== 52) return 'I1';
  for (const { faceDown, faceUp } of position.columns) {
    if (faceDown.length > 0 && faceUp.length === 0) return 'I3';
    for (let at = 1; at < faceUp.length; at++) {
      const [above, below] = [faceUp[at - 1]!, faceUp[at]!];
      if (rankOf(above) !== rankOf(below) + 1 || isRed(above) === isRed(below)) return 'I2';
    }
  }
  return undefined;
}

function movesOffered(position: Position): Move[] {
  const fromCards = Array.from({ length: 52 }, (_, card) => sourceOf(position, card)).flatMap((source) =>
    source === undefined ? [] : legalMovesFrom(position, source),
  );
  return position.stock.length + position.waste.length > 0 ? [TURN_STOCK, ...fromCards] : fromCards;
}

function seededRandom(seed: number): (below: number) => number {
  let state = seed;
  return (below) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return Math.floor((state / 4_294_967_296) * below);
  };
}

describe('T2 golden games', () => {
  it.each(golden.games)('deal $dealNumber ends as recorded', (record) => {
    const { position, movesMade } = gameAfter(record);
    expect(position).toEqual(record.end);
    expect(position.score).toBe(record.score);
    expect(isWon(position)).toBe(record.won);
    expect(movesMade).toBe(record.moves.length);
  });
});

describe('T3 random legal play', () => {
  it('keeps I1 to I4 over 2,000 games and uses every kind of move', { timeout: 120_000 }, () => {
    const random = seededRandom(20_261_219);
    const kinds = new Set<string>();
    for (let gameNumber = 1; gameNumber <= 2_000; gameNumber++) {
      let game = newGame(gameNumber * 7_919, gameNumber % 2 === 0 ? DrawMode.Three : DrawMode.One);
      while (game.moves.length < 300) {
        const offered = movesOffered(game.position);
        const others = offered.filter((move) => move.kind !== 'turn-stock');
        const choices = others.length > 0 && random(3) > 0 ? others : offered;
        const move = choices[random(choices.length)];
        if (move === undefined) break;
        game = playAll(game, [move]);
        kinds.add(move.kind);
        const broken = brokenInvariant(game.position);
        if (broken !== undefined) throw new Error(`${broken} broken in deal ${game.dealNumber} at move ${game.moves.length}`);
        if (isWon(game.position)) break;
      }
      expect(gameAfter(game).position).toEqual(game.position);
    }
    expect([...kinds].sort()).toEqual([
      'column-to-column',
      'column-to-foundation',
      'foundation-to-column',
      'turn-stock',
      'waste-to-column',
      'waste-to-foundation',
    ]);
  });
});

describe('T4 refusals', () => {
  const started = newGame(1, DrawMode.One);
  const refusalOf = (game: Game, move: unknown): string => {
    const before = JSON.stringify(game);
    const played = play(game, move as Move);
    expect(JSON.stringify(game)).toBe(before);
    return played.ok ? 'played' : played.refusal;
  };
  const oneOfEach: readonly Move[] = [
    TURN_STOCK,
    { kind: 'waste-to-foundation' },
    { kind: 'waste-to-column', column: 0 },
    { kind: 'column-to-foundation', column: 0 },
    { kind: 'column-to-column', from: 0, to: 1, count: 1 },
    { kind: 'foundation-to-column', suit: 0, column: 0 },
  ];

  it('refuses each kind of move when it is illegal', () => {
    const nothingToTurn: Game = { ...started, position: { ...started.position, stock: [], waste: [] } };
    expect(refusalOf(nothingToTurn, TURN_STOCK)).toBe('illegal-move');
    for (const move of oneOfEach.slice(1)) expect(refusalOf(started, move)).toBe('illegal-move');
  });

  it('refuses a card that does not fit', () => {
    const record = goldenGame(15_838);
    const { position } = gameAfter(record);
    const game: Game = { ...started, position };
    for (let column = 0; column < 7; column++) {
      const fits = movesOffered(position).some((move) => move.kind === 'waste-to-column' && move.column === column);
      expect(refusalOf(game, { kind: 'waste-to-column', column })).toBe(fits ? 'played' : 'illegal-move');
    }
    expect(refusalOf(game, { kind: 'column-to-column', from: 1, to: 1, count: 1 })).toBe('illegal-move');
    expect(refusalOf(game, { kind: 'column-to-column', from: 1, to: 3, count: 0 })).toBe('illegal-move');
    expect(refusalOf(game, { kind: 'column-to-column', from: 1, to: 3, count: 10 })).toBe('illegal-move');
  });

  const badNumbers = [1.5, Number.NaN, Number.POSITIVE_INFINITY, -1, 99, '1', undefined, null];
  it.each(badNumbers)('refuses %s in any numeric field of a legal move', (bad) => {
    const fieldsTried = new Set<string>();
    for (const record of golden.games) {
      for (let count = 0; count < record.moves.length; count += 3) {
        const game = gameAfter(record, count);
        for (const move of movesOffered(game.position)) {
          for (const field of Object.keys(move).filter((name) => name !== 'kind')) {
            expect(refusalOf(game, { ...move, [field]: bad })).toBe('illegal-move');
            fieldsTried.add(`${move.kind} ${field}`);
          }
        }
      }
    }
    expect([...fieldsTried].sort()).toEqual([
      'column-to-column count',
      'column-to-column from',
      'column-to-column to',
      'column-to-foundation column',
      'foundation-to-column column',
      'foundation-to-column suit',
      'waste-to-column column',
    ]);
  });

  it('refuses an unknown kind', () => {
    expect(refusalOf(started, { kind: 'peek' })).toBe('illegal-move');
    expect(refusalOf(started, {})).toBe('illegal-move');
  });

  it('refuses every move after a win, and an undo', () => {
    const won = gameAfter(goldenGame(13_202));
    for (const move of oneOfEach) expect(refusalOf(won, move)).toBe('game-is-won');
    expect(undo(won)).toEqual({ ok: false, refusal: 'game-is-won' });
  });

  it('refuses every move at the cap until one is undone', () => {
    const full = playAll(newGame(1, DrawMode.One), Array.from({ length: MAX_MOVES }, () => TURN_STOCK));
    for (const move of oneOfEach) expect(refusalOf(full, move)).toBe('move-limit');
    const undone = undo(full);
    expect(undone.ok && refusalOf(undone.value, TURN_STOCK)).toBe('played');
  });

  it('refuses an undo with no moves', () => {
    expect(undo(started)).toEqual({ ok: false, refusal: 'nothing-to-undo' });
  });
});

describe('T5 undo', () => {
  it('passes through every earlier position and keeps the count of moves made', () => {
    const record = goldenGame(23_757);
    const reached = record.moves.map((_, count) => gameAfter(record, count).position);
    let game = gameAfter(record);
    for (const earlier of reached.reverse()) {
      const undone = undo(game);
      if (!undone.ok) throw new Error(undone.refusal);
      game = undone.value;
      expect(game.position).toEqual(earlier);
      expect(game.movesMade).toBe(record.moves.length);
    }
    expect(game.moves).toEqual([]);
  });

  it('takes under 50 ms at the cap', () => {
    const full = playAll(newGame(1, DrawMode.One), Array.from({ length: MAX_MOVES }, () => TURN_STOCK));
    const startedAt = performance.now();
    const undone = undo(full);
    const took = performance.now() - startedAt;
    expect(undone.ok && undone.value.moves.length).toBe(MAX_MOVES - 1);
    expect(took).toBeLessThan(50);
  });
});

describe('T7 finishing moves', () => {
  it.each(golden.finishes)('deal $dealNumber, offered: $offered', (record) => {
    const game = gameAfter(record);
    const finish = finishingMoves(game.position, record.drawMode);
    expect(finish).toEqual(record.finish);
    expect(finish.length > 0).toBe(record.offered);
    if (record.offered) expect(isWon(playAll(game, finish).position)).toBe(true);
  });

  it('is empty for a won game and while a card lies face down', () => {
    const record = goldenGame(13_202);
    expect(finishingMoves(gameAfter(record).position, DrawMode.One)).toEqual([]);
    expect(finishingMoves(newGame(1, DrawMode.One).position, DrawMode.One)).toEqual([]);
  });
});
