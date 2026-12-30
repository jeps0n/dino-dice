import { describe, expect, it } from 'vitest';
import { initialState, transition, type GameState } from '../../src/game/state';
import { amountPlacementError, validateRoll } from '../../src/game/rules';
import { maximumPotentialReturn } from '../../src/game/maximumProfit';
import { HOUSE_RULES } from '../../src/game/gameConfig';

const funded = (extra: Partial<GameState> = {}): GameState => ({
  ...initialState(), credits: 10000, pocket: 0, ...extra,
});

describe('Committed table limit', () => {
  it('counts OFF wagers and rejects excess without spending tokens', () => {
    const state = funded({
      wagers: {
        'lay-4': 400, 'lay-10': 400, 'lay-5': 300, 'lay-9': 300,
        'place-6': 240, 'place-8': 240, 'buy-6': 200, 'buy-8': 200,
        pass: 200, field: 199, 'big-6': 200, 'big-8': 120,
      },
    });
    expect(validateRoll(state).committedTotal).toBe(2999);
    expect(validateRoll(state).workingTotal).toBeLessThan(2999);
    const atLimit = transition(state, { type: 'place', id: 'field' }).state;
    expect(validateRoll(atLimit).committedTotal).toBe(3000);
    expect(validateRoll(atLimit).valid).toBe(true);
    const rejected = transition(atLimit, { type: 'place', id: 'big-8' });
    expect(rejected.state).toBe(atLimit);
    expect(rejected.message).toContain('3000 committed');
    expect(validateRoll({ ...atLimit, wagers: { ...atLimit.wagers, 'big-8': 121 } }).valid).toBe(false);
  });

  it('applies the aggregate cap to odds and preserves the working-only threshold', () => {
    const state = funded({ point: 6, wagers: {
      pass: 1, 'lay-4': 400, 'lay-10': 400, 'lay-5': 300, 'lay-9': 300,
      'buy-6': 200, 'buy-8': 200, 'place-6': 240, 'place-8': 240,
      field: 200, 'big-6': 200, 'big-8': 200, 'hard-6': 18,
    } });
    expect(validateRoll(state).committedTotal).toBe(2899);
    expect(amountPlacementError(state, 'pass-odds', 101)).toBeNull();
    expect(amountPlacementError(state, 'pass-odds', 102)).toContain('3000 committed');
  });

  it('exposes only the approved four wager denominations', () => {
    expect(HOUSE_RULES.chipDenominations).toEqual([1,5,25,100]);
    const state = funded();
    expect(transition(state, { type: 'selectChip', amount: 500 }).state).toBe(state);
  });

  it.each([
    ['field', 800], ['place-6', 520], ['buy-6', 430], ['lay-10', 590],
    ['horn', 775], ['bonus-all', 3900],
  ] as const)('derives the maximum return for %s from settlement rules', (id, expected) => {
    expect(maximumPotentialReturn(funded(), id)).toBe(expected);
  });
});
