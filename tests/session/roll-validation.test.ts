import { describe, expect, it } from 'vitest';
import { initialState, transition, type GameState } from '../../src/game/state';
import { validateRoll, placementError } from '../../src/game/rules';
import { sessionCountdown, SESSION_TIMING } from '../../src/session/useSessionExhaustion';

describe('Individual minimum validation', () => {
  it('builds all four HORN tokens individually and enforces the minimum even with adequate working bets', () => {
    let state: GameState = { ...initialState(), credits: 10, wagers: { field: 3 } };
    for (let stake = 1; stake <= 4; stake++) {
      expect(placementError(state, 'horn')).toBeNull();
      state = transition(state, { type: 'place', id: 'horn' }).state;
      expect(state.wagers.horn).toBe(stake);
      expect(validateRoll(state).valid).toBe(stake === 4);
      if (stake < 4) expect(transition(state, { type: 'roll', dice: [1, 1] }).state).toBe(state);
    }
    state = transition(state, { type: 'clear' }).state;
    expect(validateRoll(state).valid).toBe(false);
    state = transition(state, { type: 'clear' }).state;
    expect(validateRoll(state).status).toBe('empty');
  });
  it('rejects unaffordable increments without changing a partial wager', () => {
    const state = { ...initialState(), credits: 1, chip: 5, wagers: { horn: 1 } };
    expect(transition(state, { type: 'place', id: 'horn' }).state).toBe(state);
  });
  it('does not waive the individual minimum when locked contracts are present', () => {
    const state = { ...initialState(), point: 6 as const, wagers: { pass: 3, horn: 1 } };
    expect(validateRoll(state).valid).toBe(false);
    expect(validateRoll(transition(state, { type: 'clear' }).state).status).toBe('valid');
  });
});

describe('Exhaustion warning', () => {
  it('reserves the final ten seconds of a thirty-second grace period', () => {
    expect(SESSION_TIMING.graceMs).toBe(30000);
    expect(sessionCountdown(10001)).toBe('');
    expect(sessionCountdown(10000)).toContain('10 seconds');
    expect(sessionCountdown(999)).toContain('1 second');
    expect(sessionCountdown(0)).toBe('');
  });
});
