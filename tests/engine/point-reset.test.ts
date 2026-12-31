import { describe, expect, it } from 'vitest';
import { initialState, transition, type GameState } from '../../src/game/state';
import { canResetPoint } from '../../src/game/pointReset';
import { BET_IDS } from '../../src/game/bets';

describe('Explicit point reset', () => {
  const established: GameState = { ...initialState(), point: 8, credits: 20, pocket: 80 };

  it('records a reset while preserving previous history, balances, bonus, dice and all unrelated state', () => {
    const played = transition({
      ...established, point: null, wagers: { field: 3 }, credits: 17,
    }, { type: 'roll', dice: [4, 4] }).state;
    expect(played.point).toBe(8);
    const cleared = transition(played, { type: 'clear' }).state;
    expect(cleared.point).toBe(8);
    expect(canResetPoint(cleared)).toBe(true);
    expect(transition(cleared, { type: 'reset-point' }).state).toEqual({ ...cleared, point: null, history: [{ kind: 'reset-point', pointBefore: 8 }, ...cleared.history] });
  });

  it('restores automatic phase defaults without changing token accounting', () => {
    const manual = transition(established, { type: 'toggleWorking' }).state;
    const next = transition(manual, { type: 'reset-point' }).state;
    expect(next).toEqual({ ...established, point: null, history: [{ kind: 'reset-point', pointBefore: 8 }] });
  });

  it.each(BET_IDS)('rejects reset with occupied %s, including OFF and locked bets', id => {
    const state: GameState = { ...established, wagers: { [id]: 1 }, workingOverride: false };
    expect(canResetPoint(state)).toBe(false);
    expect(transition(state, { type: 'reset-point' }).state).toBe(state);
  });

  it('rejects reset on come-out', () => {
    const state = initialState();
    expect(canResetPoint(state)).toBe(false);
    expect(transition(state, { type: 'reset-point' }).state).toBe(state);
  });

  it('keeps the point when pocketing and when clearing a locked contract', () => {
    const locked = { ...established, wagers: { pass: 1, 'buy-8': 1 } };
    const cleared = transition(locked, { type: 'clear' }).state;
    expect(cleared.point).toBe(8);
    expect(cleared.wagers).toEqual({ pass: 1 });
    expect(canResetPoint(cleared)).toBe(false);
    expect(transition(cleared, { type: 'pocket' }).state.point).toBe(8);
  });

  it('allows a fresh come-out roll after deliberate reset', () => {
    const reset = transition(established, { type: 'reset-point' }).state;
    const bet = transition(reset, { type: 'place-odds', id: 'pass-odds', amount: 3 });
    expect(bet.state).toBe(reset);
    const next = transition({ ...reset, wagers: { pass: 3 }, credits: 17 }, { type: 'roll', dice: [3, 3] }).state;
    expect(next.point).toBe(6);
  });
});

describe('Point reset history events', () => {
  it('does not increment the roll sequence or alter the last settlement', () => {
    const state = { ...initialState(), point: 6 as const, rollSequence: 9 };
    const next = transition(state, { type: 'reset-point' }).state;
    expect(next.history).toEqual([{ kind: 'reset-point', pointBefore: 6 }]);
    expect(next.rollSequence).toBe(9);
    expect(next.lastSettlement).toBe(state.lastSettlement);
    expect(next.dice).toBe(state.dice);
    expect(next.bonus).toBe(state.bonus);
    expect(transition(next, { type: 'reset-point' }).state).toBe(next);
  });
});
