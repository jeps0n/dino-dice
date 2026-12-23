import { describe, expect, it } from 'vitest';
import { initialState, transition, type GameState, type Action } from '../../src/game/state';
import { type Wagers, wagerTotal } from '../../src/game/bets';
import { type Point } from '../../src/game/gameConfig';
import { type DicePair } from '../../src/game/dice';
import { workingStatus, displayedWorking } from '../../src/game/workingState';
import { validateRoll } from '../../src/game/rules';
import { tokenUnits } from '../../src/game/tokens';

const funded = (wagers: Wagers = {}, point: Point | null = null): GameState => ({
  ...initialState(),
  pocket: 0,
  credits: 100 - wagerTotal(wagers),
  wagers,
  point,
});
const apply = (state: GameState, ...actions: Action[]) =>
  actions.reduce((current, action) => transition(current, action).state, state);
const roll = (state: GameState, total: number) =>
  apply(state, { type: 'roll', dice: [Math.max(1, total - 6), Math.min(6, total - 1)] as DicePair });

function conserved(state: GameState) {
  expect(tokenUnits(state.pocket + state.credits + wagerTotal(state.wagers)))
    .toBe(tokenUnits(100 + state.lineNet + state.bonusNet + state.independentNet + state.roundingNet));
}

describe('Independent self-service settlement', () => {
  it.each([
    [2, 2], [3, 1], [4, 1], [5, -1], [6, -1], [7, -1],
    [8, -1], [9, 1], [10, 1], [11, 1], [12, 3],
  ])('settles FIELD on %i at net multiplier %i in both phases', (total, multiplier) => {
    for (const point of [null, 6] as const) {
      const state = funded({ field: 5 }, point);
      const next = roll(state, total);
      expect(next.wagers).toEqual({});
      expect(next.independentNet).toBe(5 * multiplier);
      expect(next.credits).toBe(100 + 5 * multiplier);
      conserved(next);
      expect(roll(next, total)).toBe(next);
    }
  });

  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])('resolves BIG 6 and BIG 8 separately on %i', total => {
    for (const point of [null, 4] as const) {
      const state = funded({ 'big-6': 3, 'big-8': 5 }, point);
      const next = roll(state, total);
      const expected = total === 7 ? {} : state.wagers;
      expect(next.wagers).toEqual(expected);
      expect(next.independentNet).toBe(total === 7 ? -8 : total === 6 ? 3 : total === 8 ? 5 : 0);
      conserved(next);
    }
  });

  it.each([null, 4] as const)('always counts FIELD and BIG stakes with explicit OFF at point %s', point => {
    const state = { ...funded({ field: 1, 'big-6': 1, 'big-8': 1, 'place-4': 5 }, point),
      workingOverride: false, hardWorkingOverride: false, oddsWorkingOverride: false, layWorkingOverride: false };
    for (const id of ['field', 'big-6', 'big-8'] as const) expect(workingStatus(state, id)).toBe(true);
    expect(validateRoll(state)).toMatchObject({ workingTotal: 3, valid: true });
    const next = roll(state, 6);
    expect(next.wagers).toEqual({ 'big-6': 1, 'big-8': 1, 'place-4': 5 });
    expect(next.workingOverride).toBe(false);
    conserved(next);
  });

  it('combines retained pass, true odds, Field loss, Big win and bonus payout in the same roll', () => {
    const state = {
      ...funded({ pass: 3, 'pass-odds': 3, field: 5, 'big-6': 5, 'bonus-small': 1, 'hard-6': 3 }, 6),
      bonus: { open: false, seen: [2, 3, 4, 5] },
    };
    const next = roll(state, 6);
    expect(next.wagers).toEqual({ pass: 3, 'big-6': 5 });
    expect(next.lineNet).toBe(6.6);
    expect(next.independentNet).toBe(-3);
    expect(next.bonusNet).toBe(30);
    conserved(next);
  });

  it('clears independent stakes without locking and leaves OFF Place and Buy unchanged', () => {
    const state = funded({ field: 3, 'big-6': 3, 'big-8': 3, horn: 5, 'hard-6': 5, 'place-4': 5, 'buy-4': 5, 'lay-8': 5 });
    const next = roll(state, 7);
    expect(next.wagers).toEqual({ 'place-4': 5, 'buy-4': 5, 'hard-6': 5 });
    expect(apply(next, { type: 'clear' }).wagers).toEqual({});
    conserved(next);
  });

  it('expires pre-arming on clear, pocket, or a completed roll without controlled stakes', () => {
    const prearmed = apply(funded({ field: 3 }), { type: 'toggleWorking' });
    expect(displayedWorking(prearmed)).toBe(true);
    for (const next of [apply(prearmed, { type: 'clear' }), apply(prearmed, { type: 'pocket' }), roll(prearmed, 11)]) {
      expect(next.workingOverride).toBeNull();
      expect(next.hardWorkingOverride).toBeNull();
      expect(next.oddsWorkingOverride).toBeNull();
      expect(next.layWorkingOverride).toBeNull();
      conserved(next);
    }
  });
});
