import { describe, expect, it } from 'vitest';
import { initialState, transition, type GameState, type Action } from '../../src/game/state';
import { rollTone, rollAnnouncement, type RollRecord } from '../../src/game/history';
import { validateStagedTokens, stagedTotal, pocketableTotal } from '../../src/game/pocket';
import { isLocked, isRemovable, clearableLastBet } from '../../src/game/wagerRemoval';
import { eligibilityError } from '../../src/game/rules';
import { workingStatus } from '../../src/game/workingState';
import { wagerTotal } from '../../src/game/bets';
import { HOUSE_RULES } from '../../src/game/gameConfig';

const apply = (state: GameState, ...actions: Action[]) =>
  actions.reduce((current, action) => transition(current, action).state, state);
const funded = () => apply(initialState(), { type: 'insert', amount: 100 });
const rollReady = () => apply(funded(), { type: 'selectChip', amount: 5 }, { type: 'place', id: 'lay-10' });
const lockedBonus = () => apply(rollReady(), { type: 'place', id: 'bonus-small' }, { type: 'roll', dice: [2, 2] });

describe('Atomic staged token transfers', () => {
  it('stages additive denominations without altering either balance until commit', () => {
    const state = initialState();
    const selection = [20, 20, 5];
    expect(stagedTotal(selection)).toBe(45);
    expect(validateStagedTokens(selection, state.pocket)).toBeNull();
    expect(state).toMatchObject({ pocket: 100, credits: 0 });
    const next = apply(state, { type: 'insert-staged', amounts: selection });
    expect(next).toMatchObject({ pocket: 55, credits: 45 });
    expect(next.chip).toBe(state.chip);
  });
  it.each([[ [100, 1] ], [ [3] ], [ [] ], [ [-1] ], [ [1.5] ]])('rejects invalid selection %j atomically', selection => {
    const s = initialState();
    expect(transition(s, { type: 'insert-staged', amounts: selection }).state).toBe(s);
  });
  it('accepts exact pocket balance and conserves tokens', () => {
    const s = apply(initialState(), { type: 'insert-staged', amounts: [100] });
    expect(s.pocket).toBe(0);
    expect(s.credits).toBe(100);
    expect(s.pocket + s.credits + wagerTotal(s.wagers)).toBe(100);
  });
});

describe('Independent lock and clearing behavior', () => {
  it('one clear reverses precisely the most recent denomination, next clears all unlocked regions', () => {
    const s = apply(funded(), { type: 'place', id: 'field' }, { type: 'selectChip', amount: 5 },
      { type: 'place', id: 'place-6' }, { type: 'place', id: 'field' });
    expect(clearableLastBet(s)).toEqual({ id: 'field', amount: 5 });
    const once = apply(s, { type: 'clear' });
    expect(once.wagers).toEqual({ field: 1, 'place-6': 5 });
    expect(once.lastBet).toBeNull();
    expect(apply(once, { type: 'clear' }).wagers).toEqual({});
    expect(clearableLastBet(apply(once, { type: 'place', id: 'field' }))).not.toBeNull();
  });
  it('locks bonus only after entry and does not mistake working OFF or ineligible as locked', () => {
    const entry = apply(funded(), { type: 'place', id: 'bonus-small' }, { type: 'place', id: 'place-4' });
    expect(isLocked('bonus-small', entry)).toBe(false);
    expect(workingStatus(entry, 'place-4')).toBe(false);
    expect(isRemovable('place-4', entry)).toBe(true);
    const locked = lockedBonus();
    expect(isLocked('bonus-small', locked)).toBe(true);
    expect(eligibilityError(locked, 'bonus-small')).not.toBeNull();
    expect(eligibilityError(locked, 'pass')).not.toBeNull();
    expect(isLocked('pass', locked)).toBe(false);
    const cleared = apply(locked, { type: 'clear' });
    expect(cleared.wagers).toEqual({ 'bonus-small': 5 });
    expect(cleared.credits).toBe(95);
    expect(apply(cleared, { type: 'clear' }).wagers).toEqual(cleared.wagers);
  });
  it('pockets every available token and unlocked wager, while retaining committed bonus stakes', () => {
    const s = lockedBonus();
    expect(pocketableTotal(s)).toBe(95);
    const next = apply(s, { type: 'pocket' });
    expect(next).toMatchObject({ pocket: 95, credits: 0, wagers: { 'bonus-small': 5 }, lastBet: null });
    expect(pocketableTotal(next)).toBe(0);
    expect(apply(next, { type: 'pocket' })).toBe(next);
    expect(next.pocket + next.credits + wagerTotal(next.wagers)).toBe(100 + next.bonusNet);
  });
  it('does not leave an undo entry after pocket all', () => {
    const s = apply(funded(), { type: 'place', id: 'pass' }, { type: 'pocket' });
    expect(s.lastBet).toBeNull();
    expect(s.wagers).toEqual({});
    expect(s.pocket).toBe(100);
  });
});

describe('Objective roll history and table announcements', () => {
  it.each([2, 3, 7, 11, 12])('colors come-out %i blue with phase-appropriate announcement', total => {
    const record: RollRecord = { total, pointBefore: null };
    expect(rollTone(record)).toBe('blue');
    expect(rollAnnouncement(record)).toBe(total === 7 || total === 11 ? 'WINNER' : 'CRAPS');
  });
  it.each([4, 5, 6, 8, 9, 10])('colors come-out %i neutral', total => {
    expect(rollTone({ total, pointBefore: null })).toBe('neutral');
    expect(rollAnnouncement({ total, pointBefore: null })).toBe(total === 12 ? 'CRAPS' : null);
  });
  it.each([2, 3, 4, 5, 8, 9, 10, 11, 12])('colors point-on %i neutral', total => {
    expect(rollTone({ total, pointBefore: 6 })).toBe('neutral');
    expect(rollAnnouncement({ total, pointBefore: 6 })).toBeNull();
  });
  it('colors a made point blue', () => {
    expect(rollTone({ total: 6, pointBefore: 6 })).toBe('blue');
  });
  it('distinguishes seven-out and point made using the pre-roll point, not player wagers', () => {
    const established = apply(rollReady(), { type: 'roll', dice: [3, 3] });
    const winner = apply(established, { type: 'roll', dice: [3, 3] });
    const out = apply(established, { type: 'roll', dice: [3, 4] });
    expect(winner.point).toBeNull();
    expect(winner.history[0]).toEqual({ total: 6, pointBefore: 6 });
    expect(rollAnnouncement(winner.history[0])).toBe('WINNER');
    expect(rollTone(winner.history[0])).toBe('blue');
    expect(out.history[0]).toEqual({ total: 7, pointBefore: 6 });
    expect(rollAnnouncement(out.history[0])).toBe('OUT');
    expect(rollTone(out.history[0])).toBe('red');

  });
  it('preserves pending configuration', () => {
    expect(HOUSE_RULES.allTallSmall.all).toBe(155);
    expect(HOUSE_RULES.history.capacity).toBe(100);
  });
});

describe('Fractional pocket balances', () => {
  it('carries a fractional settled profit through pocketing and a subsequent staged insertion', () => {
    const before = { ...initialState(), point: 4 as const, pocket: 0, credits: 97,
      wagers: { 'place-6': 1, 'come-9': 2 } };
    const rolled = apply(before, { type: 'roll', dice: [3, 3] });
    expect(rolled.credits).toBe(98.17);
    const pocketed = apply(rolled, { type: 'pocket' });
    expect(pocketed).toMatchObject({ pocket: 99.17, credits: 0, wagers: { 'come-9': 2 } });
    const next = apply(pocketed, { type: 'insert-staged', amounts: [20, 20, 20, 20, 5, 5, 5, 1, 1, 1, 1] });
    expect(next).toMatchObject({ pocket: .17, credits: 99, wagers: { 'come-9': 2 } });
  });

  it('does not round fractional pocket balances up to authorize an unaffordable denomination', () => {
    const state = { ...initialState(), pocket: 4.99, credits: 0 };
    const rejected = transition(state, { type: 'insert-staged', amounts: [5] });
    expect(rejected.state).toBe(state);
    expect(rejected.message).toBe('Not enough Pocket Tokens.');
    const accepted = apply(state, { type: 'insert-staged', amounts: [1, 1, 1, 1] });
    expect(accepted).toMatchObject({ pocket: .99, credits: 4 });
  });
});
