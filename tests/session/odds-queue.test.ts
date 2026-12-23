import { describe, expect, it } from 'vitest';
import { remainingOddsOffers } from '../../src/session/useOddsQueue';
import type { OddsOffer } from '../../src/game/oddsOffers';

describe('Odds offer decisions', () => {
  const first: OddsOffer = { id: 'pass-odds', point: 6, base: 1 };
  const next: OddsOffer = { id: 'come-9-odds', point: 9, base: 2 };

  it('advances one offer after an ordinary decision', () => {
    expect(remainingOddsOffers([first, next], first)).toEqual([next]);
  });

  it('declines every pending offer when opening the pocket', () => {
    expect(remainingOddsOffers([first, next], first, true)).toEqual([]);
  });

  it('cannot reopen or advance a queue from a stale timeout', () => {
    const queue = [next];
    expect(remainingOddsOffers(queue, first)).toBe(queue);
    expect(remainingOddsOffers([], first)).toEqual([]);
  });

  it('clears queued offers even if no current offer is visible', () => {
    expect(remainingOddsOffers([first, next], undefined, true)).toEqual([]);
  });
});
