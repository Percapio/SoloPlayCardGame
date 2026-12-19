import { describe, expect, it } from 'vitest';
import { GameClock } from '../../src/ui/clock';
import { timeText } from '../../src/ui/stats-rail';

function clockAt(): { clock: GameClock; pass: (milliseconds: number) => void } {
  let now = 5_000.25;
  return {
    clock: new GameClock(() => now),
    pass: (milliseconds) => {
      now += milliseconds;
    },
  };
}

describe('T11 clock', () => {
  it('starts at zero and counts only once started', () => {
    const { clock, pass } = clockAt();
    pass(700);
    expect(clock.tick()).toBe(0);
    clock.start();
    pass(250);
    expect(clock.tick()).toBe(250);
    clock.start();
    pass(250);
    expect(clock.tick()).toBe(500);
  });

  it('counts up to each pause and nothing during it', () => {
    const { clock, pass } = clockAt();
    clock.start();
    for (let pause = 1; pause <= 3; pause++) {
      pass(100);
      clock.setVisible(false);
      expect(clock.elapsed()).toBe(pause * 150 - 50);
      pass(900);
      clock.tick();
      pass(60_000);
      clock.setVisible(false);
      clock.setVisible(true);
      expect(clock.tick()).toBe(pause * 150 - 50);
      pass(50);
      clock.setVisible(true);
      expect(clock.tick()).toBe(pause * 150);
    }
  });

  it('counts nothing until visible when it starts hidden', () => {
    const { clock, pass } = clockAt();
    clock.setVisible(false);
    clock.start();
    pass(800);
    clock.setVisible(true);
    pass(30);
    expect(clock.tick()).toBe(30);
  });

  it('adds at most one second for a long gap', () => {
    const { clock, pass } = clockAt();
    clock.start();
    pass(3_600_000);
    expect(clock.tick()).toBe(1_000);
  });

  it('counts up to the moment it stops, and starts again from there', () => {
    const { clock, pass } = clockAt();
    clock.start();
    pass(120);
    clock.stop();
    pass(500);
    expect([clock.tick(), clock.elapsed()]).toEqual([120, 120]);
    clock.start();
    pass(10);
    expect(clock.tick()).toBe(130);
    clock.reset();
    pass(10);
    expect(clock.tick()).toBe(0);
  });

  it('reads the time without changing it', () => {
    const { clock, pass } = clockAt();
    clock.start();
    pass(400);
    expect([clock.elapsed(), clock.elapsed()]).toEqual([0, 0]);
    expect(clock.tick()).toBe(400);
  });

  it.each([
    [0, '0:00'],
    [999, '0:00'],
    [252_400, '4:12'],
    [3_599_999, '59:59'],
    [3_753_000, '1:02:33'],
    [36_000_000, '10:00:00'],
  ])('shows %i ms as %s', (elapsed, text) => {
    expect(timeText(elapsed)).toBe(text);
  });
});
