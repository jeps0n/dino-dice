import { describe, expect, it } from 'vitest';
import { initialState, transition, type Action, type GameState } from '../../src/game/state';
import { wagerTotal } from '../../src/game/bets';

const apply = (state: GameState, ...actions: Action[]) =>
  actions.reduce((current, action) => transition(current, action).state, state);
const funded = () => apply(initialState(), { type: 'insert', amount: 100 });

describe('Credit handling', () => {
  it('starts with 100 pocket credits and zero game credits', () => {
    expect(initialState()).toMatchObject({ pocket: 100, credits: 0, wagers: {} });
  });
  it('supports successive insertions and rejects invalid or unaffordable amounts', () => {
    const state = apply(initialState(), { type: 'insert', amount: 20 }, { type: 'insert', amount: 5 }, { type: 'insert', amount: 1 });
    expect(state).toMatchObject({ pocket: 74, credits: 26 });
    expect(apply(state, { type: 'insert', amount: 100 }, { type: 'insert', amount: 25 })).toEqual(state);
  });
  it('returns available and unlocked tokens to pocket', () => {
    const state = apply(funded(), { type: 'place', id: 'pass' }, { type: 'pocket' });
    expect(state).toMatchObject({ pocket: 100, credits: 0, wagers: {} });
  });
  it('rejects wagers without enough credits', () => {
    expect(apply(initialState(), { type: 'place', id: 'pass' })).toEqual(initialState());
    const state = apply({ ...funded(), credits: 99 }, { type: 'selectChip', amount: 100 });
    expect(apply(state, { type: 'place', id: 'field' })).toEqual(state);
  });
});

describe('Placement and clearing', () => {
  it('allows a one-credit Pass alongside other wagers', () => {
    const state = apply(funded(), { type: 'place', id: 'pass' }, { type: 'place', id: 'field' }, { type: 'place', id: 'place-6' });
    expect(wagerTotal(state.wagers)).toBe(3);
    expect(state.wagers.pass).toBe(1);
  });
  it('accumulates wager amounts and clears only the last placement', () => {
    const state = apply(funded(), { type: 'place', id: 'pass' }, { type: 'selectChip', amount: 5 }, { type: 'place', id: 'pass' });
    expect(state.wagers.pass).toBe(6);
    const cleared = apply(state, { type: 'clear' });
    expect(cleared).toMatchObject({ credits: 99, wagers: { pass: 1 }, lastBet: null });
    expect(apply(cleared, { type: 'clear' })).toMatchObject({ credits: 100, wagers: {}, lastBet: null });
  });
  it('new placements restore the single undo reference', () => {
    const state = apply(funded(), { type: 'place', id: 'pass' }, { type: 'clear' }, { type: 'place', id: 'field' });
    expect(state.lastBet).toEqual({ id: 'field', amount: 1 });
  });
  it('prevents opposing line and number wagers', () => {
    const state = apply(funded(), { type: 'place', id: 'pass' }, { type: 'place', id: 'buy-6' });
    expect(apply(state, { type: 'place', id: 'dont-pass' }, { type: 'place', id: 'lay-6' })).toEqual(state);
  });
  it('allows Place and Buy on the same number under provisional rules', () => {
    expect(apply(funded(), { type: 'place', id: 'place-4' }, { type: 'place', id: 'buy-4' }).wagers).toEqual({ 'place-4': 1, 'buy-4': 1 });
  });
  it('requires a point for Come and requires a parent for line odds', () => {
    const state = funded();
    expect(apply(state, { type: 'place', id: 'come' }, { type: 'place', id: 'pass-odds' })).toEqual(state);
    const point = apply(state, { type: 'selectChip', amount: 5 }, { type: 'place', id: 'field' }, { type: 'roll', dice: [3, 3] }, { type: 'selectChip', amount: 1 });
    expect(apply(point, { type: 'place', id: 'pass-odds' })).toEqual(point);
    expect(apply(point, { type: 'place', id: 'pass' })).toBe(point);
    const supported = apply(state, { type: 'place', id: 'pass' }, { type: 'selectChip', amount: 5 },
      { type: 'place', id: 'field' }, { type: 'roll', dice: [3, 3] }, { type: 'selectChip', amount: 1 });
    expect(apply(supported, { type: 'place', id: 'pass-odds' }).wagers).toEqual({ pass: 1, 'pass-odds': 1 });
  });
  it('enforces the configured odds cap', () => {
    const state = { ...funded(), credits: 101, wagers: { pass: 1, 'pass-odds': 200 }, point: 6 as const };
    expect(transition(state, { type: 'place', id: 'pass-odds' }).message).toBe('The maximum Pass Line Odds bet is 200 tokens.');
  });
  it('does not alter the point when working bets are toggled', () => {
    const state = apply(funded(), { type: 'selectChip', amount: 5 }, { type: 'place', id: 'field' }, { type: 'roll', dice: [5, 5] }, { type: 'toggleWorking' });
    expect(state).toMatchObject({ point: 10, workingOverride: false });
  });
  it('resets the table point and collects the lost Pass stake', () => {
    const state = apply(funded(), { type: 'selectChip', amount: 5 }, { type: 'place', id: 'pass' },
      { type: 'roll', dice: [2, 2] }, { type: 'place', id: 'pass-odds' });
    const next = apply(state, { type: 'roll', dice: [3, 4] });
    expect(next).toMatchObject({ point: null, lastBet: null, wagers: {}, credits: state.credits, lineNet: -10 });
    expect(apply(next, { type: 'clear' }).wagers).toEqual({});
  });
  it('conserves all virtual credits across placement, undo and pocket transfer', () => {
    const state = apply(funded(), { type: 'place', id: 'pass' }, { type: 'place', id: 'field' }, { type: 'clear' }, { type: 'pocket' });
    expect(state.pocket + state.credits + wagerTotal(state.wagers)).toBe(100);
  });
});
