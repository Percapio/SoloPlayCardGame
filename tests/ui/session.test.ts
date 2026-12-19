import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DrawMode, finishingMoves, MAX_MOVES, type Move } from '../../src/core';
import { GameClock } from '../../src/ui/clock';
import { GameSession, type SessionChange, type SessionView } from '../../src/ui/session';
import { golden, goldenGame } from '../golden';

const TURN_STOCK: Move = { kind: 'turn-stock' };
const FINISHABLE = golden.finishes.find((record) => record.offered)!;

interface Seen {
  readonly change: SessionChange;
  readonly view: SessionView;
}

function sessionAfter(record: { dealNumber: number; drawMode: DrawMode; moves: readonly Move[] }, count?: number) {
  const clock = new GameClock(() => Date.now());
  const session = new GameSession(clock, record.dealNumber, record.drawMode);
  for (const move of record.moves.slice(0, count)) expect(session.submit(move).ok).toBe(true);
  const seen: Seen[] = [];
  session.onChange((view, change) => seen.push({ view, change }));
  return { clock, session, seen };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('T12 session', () => {
  it('tells listeners once per change, with the kind of change', () => {
    const { session, seen } = sessionAfter({ dealNumber: 1, drawMode: DrawMode.One, moves: [] });
    session.submit(TURN_STOCK);
    session.undo();
    session.start(2, DrawMode.Three);
    expect(seen.map(({ change }) => change)).toEqual(['move', 'undo', 'new-game']);
    expect(seen.map(({ view }) => view.game.moves.length)).toEqual([1, 0, 0]);
    expect(seen[2]!.view.game).toMatchObject({ dealNumber: 2, drawMode: 3, movesMade: 0 });
  });

  it('changes nothing and tells nobody when it refuses', () => {
    const { session, seen } = sessionAfter({ dealNumber: 1, drawMode: DrawMode.One, moves: [] });
    const before = session.view();
    expect(session.undo()).toEqual({ ok: false, refusal: 'nothing-to-undo' });
    expect(session.submit({ kind: 'waste-to-foundation' })).toEqual({ ok: false, refusal: 'illegal-move' });
    expect(session.finish()).toEqual({ ok: false, refusal: 'finish-not-offered' });
    expect(session.view()).toEqual(before);
    expect(before).toMatchObject({ phase: 'playing', canUndo: false, canFinish: false });
    expect(seen).toEqual([]);
  });

  it('offers undo only while playing with a move in effect', () => {
    const { session } = sessionAfter({ dealNumber: 1, drawMode: DrawMode.One, moves: [TURN_STOCK] });
    expect(session.view().canUndo).toBe(true);
    session.undo();
    expect(session.view().canUndo).toBe(false);
  });

  it('runs the clock from the first move to the win', () => {
    const record = goldenGame(13_202);
    const { clock, session } = sessionAfter(record, 0);
    vi.advanceTimersByTime(900);
    expect(clock.tick()).toBe(0);
    for (const move of record.moves) {
      session.submit(move);
      vi.advanceTimersByTime(100);
      clock.tick();
    }
    expect(session.view().phase).toBe('won');
    expect(clock.tick()).toBe((record.moves.length - 1) * 100);
    session.start(1, DrawMode.One);
    vi.advanceTimersByTime(500);
    expect(clock.tick()).toBe(0);
  });

  it('is final after a win', () => {
    const { session, seen } = sessionAfter(goldenGame(13_202));
    expect(session.view()).toMatchObject({ phase: 'won', canUndo: false, canFinish: false });
    for (const attempt of [session.submit(TURN_STOCK), session.undo(), session.finish()]) {
      expect(attempt).toEqual({ ok: false, refusal: 'not-playing' });
    }
    expect(seen).toEqual([]);
  });

  it('plays a finish move by move and wins', () => {
    const { session, seen } = sessionAfter(FINISHABLE);
    expect(session.view().canFinish).toBe(true);
    expect(session.finish().ok).toBe(true);
    expect(session.view()).toMatchObject({ phase: 'finishing', canUndo: false, canFinish: false });
    for (const attempt of [session.submit(TURN_STOCK), session.undo(), session.finish()]) {
      expect(attempt).toEqual({ ok: false, refusal: 'not-playing' });
    }
    vi.runAllTimers();
    expect(seen.map(({ change }) => change)).toEqual(['finish', ...FINISHABLE.finish.map(() => 'move')]);
    expect(seen.filter(({ view }) => view.phase === 'won')).toHaveLength(1);
    expect(session.view().game.movesMade).toBe(FINISHABLE.moves.length + FINISHABLE.finish.length);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops a finish when a new game starts', () => {
    const { session, seen } = sessionAfter(FINISHABLE);
    session.finish();
    vi.advanceTimersByTime(200);
    session.start(5, DrawMode.One);
    const changes = seen.length;
    vi.runAllTimers();
    expect(seen).toHaveLength(changes);
    expect(session.view()).toMatchObject({ phase: 'playing', game: { dealNumber: 5, movesMade: 0 } });
  });

  it('stops a finish when a listener starts a new game', () => {
    const { session } = sessionAfter(FINISHABLE);
    session.onChange((_, change) => {
      if (change === 'move') session.start(5, DrawMode.One);
    });
    session.finish();
    vi.runAllTimers();
    expect(session.view()).toMatchObject({ phase: 'playing', game: { dealNumber: 5, movesMade: 0 } });
  });

  it('returns to play when a finish is stopped, and can finish again', () => {
    const { session, seen } = sessionAfter(FINISHABLE);
    session.stopFinishing();
    expect(session.view().canFinish).toBe(true);
    session.finish();
    vi.advanceTimersByTime(200);
    const changes = seen.length;
    session.stopFinishing();
    vi.runAllTimers();
    expect(seen).toHaveLength(changes);
    expect(session.view()).toMatchObject({ phase: 'playing', canUndo: true, canFinish: true });
    session.finish();
    vi.runAllTimers();
    expect(session.view().phase).toBe('won');
  });

  it('can be stopped after a listener throws during a finish', () => {
    const { session } = sessionAfter(FINISHABLE);
    let moves = 0;
    session.onChange((_, change) => {
      if (change === 'move' && ++moves === 3) throw new Error('listener failed');
    });
    session.finish();
    expect(() => vi.runAllTimers()).toThrow('listener failed');
    expect(session.view().phase).toBe('finishing');
    session.stopFinishing();
    expect(session.view()).toMatchObject({ phase: 'playing', canUndo: true });
    expect(session.undo().ok).toBe(true);
  });

  // A full pass of the stock before the first move changes nothing but the number of moves, so each number
  // of passes brings the same finish to the cap at a different point.
  it('offers a finish that ends exactly at the cap, and not one move over it', { timeout: 60_000 }, () => {
    const stockPass = Array.from({ length: 25 }, () => TURN_STOCK);
    const met = new Set<string>();
    for (let passes = 0; passes < 7; passes++) {
      const moves = [...Array.from({ length: passes }, () => stockPass).flat(), ...FINISHABLE.moves];
      const { session } = sessionAfter({ ...FINISHABLE, moves });
      while (MAX_MOVES - session.view().game.moves.length > 60) session.submit(TURN_STOCK);
      while (session.view().game.moves.length < MAX_MOVES) {
        const { game, canFinish } = session.view();
        const needed = finishingMoves(game.position, game.drawMode).length;
        const room = MAX_MOVES - game.moves.length;
        expect(canFinish).toBe(needed > 0 && needed <= room);
        if (needed === room) met.add('exactly at the cap');
        if (needed === room + 1) met.add('one move over');
        session.submit(TURN_STOCK);
      }
    }
    expect([...met].sort()).toEqual(['exactly at the cap', 'one move over']);
  });
});
