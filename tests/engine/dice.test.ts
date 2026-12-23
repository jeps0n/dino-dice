import { describe, expect, it } from 'vitest';
import { initialState, transition, type Action, type GameState } from '../../src/game/state';
import { diceTotal, rollDice, resolvePoint, isDicePair } from '../../src/game/dice';
import { validateRoll } from '../../src/game/rules';
import { POINTS } from '../../src/game/gameConfig';

const apply = (state: GameState, ...actions: Action[]) =>
  actions.reduce((current, action) => transition(current, action).state, state);
const ready = () => apply(initialState(), { type: 'insert', amount: 100 }, { type: 'selectChip', amount: 5 }, { type: 'place', id: 'lay-10' });

describe('Dice and point cycle', () => {
  it('samples each die independently across the face range', () => {
    const samples = [0, .999999];
    expect(rollDice(() => samples.shift()!)).toEqual([1, 6]);
    expect(diceTotal([6, 6])).toBe(12);
    expect(isDicePair([0, 6])).toBe(false);
    expect(isDicePair([1, 6, 2])).toBe(false);
  });
  it.each(POINTS)('establishes %i and clears the point when it is made', point => {
    expect(resolvePoint(null, point).point).toBe(point);
    expect(resolvePoint(point, point).point).toBeNull();
    expect(resolvePoint(point, 7).point).toBeNull();
  });
  it.each([2, 3, 7, 11, 12])('stays off on a come-out %i', total => {
    expect(resolvePoint(null, total).point).toBeNull();
  });
  it('retains a point on all non-resolution totals', () => {
    for (const total of [2, 3, 4, 5, 8, 9, 10, 11, 12]) {
      expect(resolvePoint(6, total).point).toBe(6);
    }
  });
  it('preserves pending wagers, settles winners and resets undo on every completed roll', () => {
    const state = ready();
    const point = apply(state, { type: 'roll', dice: [3, 3] });
    expect(point).toMatchObject({
      point: 6,
      dice: [3, 3],
      lastBet: null,
      wagers: state.wagers,
      credits: state.credits,
      pocket: state.pocket,
    });
    const off = apply(point, { type: 'roll', dice: [3, 4] });
    expect(off).toMatchObject({ point: null, dice: [3, 4], wagers: {}, credits: 102.38 });
    expect(apply(off, { type: 'place', id: 'lay-4' }, { type: 'roll', dice: [5, 5] }).point).toBe(10);
  });
  it('blocks rolling below the collective minimum', () => {
    const state = apply(initialState(), { type: 'insert', amount: 5 }, { type: 'place', id: 'pass' });
    expect(apply(state, { type: 'roll', dice: [3, 3] })).toBe(state);
  });
  it('rejects malformed dice before updating game state', () => {
    const state = ready();
    expect(apply(state, { type: 'roll', dice: [0, 6] } as unknown as Action)).toBe(state);
  });
  it('clears all rather than undoing the prior roll interval', () => {
    const state = apply(ready(), { type: 'roll', dice: [1, 3] }, { type: 'clear' });
    expect(state).toMatchObject({ point: 4, credits: 100, wagers: {}, lastBet: null });
  });
});

describe('Wager validation', () => {
  it('distinguishes empty, invalid and valid totals', () => {
    expect(validateRoll(initialState()).status).toBe('empty');
    expect(validateRoll({ ...initialState(), wagers: { pass: 1 } }).status).toBe('invalid');
    expect(validateRoll({ ...initialState(), wagers: { pass: 1, field: 2 } })).toMatchObject({ status: 'valid', committedTotal: 3, valid: true });
    expect(validateRoll({ ...initialState(), wagers: { 'place-6': 3 } }).valid).toBe(false);
  });
  it('rejects conflicting totals regardless of amount', () => {
    expect(validateRoll({ ...initialState(), wagers: { pass: 5, 'dont-pass': 5 } }).valid).toBe(false);
    expect(validateRoll({ ...initialState(), wagers: { 'lay-6': 5, 'place-6': 5 } }).valid).toBe(false);
  });
  it('keeps the committed total when working status changes', () => {
    const state = ready();
    const toggled = apply(state, { type: 'toggleWorking' });
    expect(toggled.wagers).toEqual(state.wagers);
    expect(validateRoll(toggled)).toEqual(validateRoll(state));
  });
});
