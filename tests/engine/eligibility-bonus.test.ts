import { describe, expect, it } from 'vitest';
import { initialState, transition, type Action, type GameState } from '../../src/game/state';
import { BET_IDS, BONUS_IDS, PROP_IDS, wagerTotal } from '../../src/game/bets';
import { eligibilityError } from '../../src/game/rules';
import { workingStatus, displayedWorking } from '../../src/game/workingState';
import { HOUSE_RULES as RULES } from '../../src/game/gameConfig';
import { appendRoll, maxHistoryOffset, type RollRecord } from '../../src/game/history';
import type { DicePair } from '../../src/game/dice';

const apply = (s: GameState, ...actions: Action[]) => actions.reduce((state, action) => transition(state, action).state, s);
const funded = () => apply(initialState(), { type: 'insert', amount: 100 });
const roll = (s: GameState, dice: DicePair) => apply(s, { type: 'roll', dice });
const basis = () => apply(funded(), { type: 'selectChip', amount: 5 }, { type: 'place', id: 'lay-10' });
const bonusReady = () => apply(basis(), { type: 'selectChip', amount: 1 },
  ...BONUS_IDS.map(id => ({ type: 'place' as const, id })));

describe('Wager eligibility and denomination', () => {
  it('preserves unique IDs and includes all active proposition and bonus regions', () => {
    expect(new Set(BET_IDS).size).toBe(BET_IDS.length);
    for (const id of [...PROP_IDS, ...BONUS_IDS]) expect(eligibilityError(funded(), id)).toBeNull();
  });
  it('enforces primary line and Come phase rules', () => {
    const off = funded();
    const on = roll(basis(), [3, 3]);
    for (const id of ['pass', 'dont-pass'] as const) {
      expect(eligibilityError(off, id)).toBeNull();
      expect(eligibilityError(on, id)).not.toBeNull();
    }
    for (const id of ['come', 'dont-come'] as const) {
      expect(eligibilityError(off, id)).not.toBeNull();
      expect(eligibilityError(on, id)).toBeNull();
    }
  });
  it('keeps number and proposition regions available across phases', () => {
    const on = roll(basis(), [3, 3]);
    for (const id of ['place-4', 'buy-4', 'lay-4', 'field', ...PROP_IDS] as const) {
      expect(eligibilityError(funded(), id)).toBeNull();
      expect(eligibilityError(on, id)).toBeNull();
    }
  });
  it('blocks conflicting regions before hover or placement', () => {
    const s = apply(funded(), { type: 'place', id: 'pass' }, { type: 'place', id: 'buy-4' });
    expect(eligibilityError(s, 'dont-pass')).not.toBeNull();
    expect(eligibilityError(s, 'lay-4')).not.toBeNull();
  });
  it('does not change denomination or deduct tokens when unaffordable', () => {
    const s = apply(initialState(), { type: 'insert', amount: 5 }, { type: 'place', id: 'field' },
      { type: 'place', id: 'field' }, { type: 'selectChip', amount: 5 });
    expect(s.credits).toBe(3);
    expect(eligibilityError(s, 'field')).toBeNull();
    expect(transition(s, { type: 'place', id: 'field' })).toEqual({ state: s, message: 'Not enough Game Tokens.' });

  });
});

describe('Independent working state', () => {
  it('defaults Place/Buy and Hardways OFF on come-out', () => {
    const off = funded();
    expect(displayedWorking(off)).toBe(false);
    expect(workingStatus(off, 'buy-4')).toBe(false);
    expect(workingStatus(off, 'hard-4')).toBe(false);
    const on = roll(basis(), [3, 3]);
    expect(workingStatus(on, 'place-4')).toBe(true);
    expect(workingStatus(on, 'hard-4')).toBe(true);
  });
  it('persists a manual override without locking eligible regions', () => {
    const on = apply(funded(), { type: 'toggleWorking' });
    expect(workingStatus(on, 'place-4')).toBe(true);
    const s = apply(on, { type: 'selectChip', amount: 5 }, { type: 'place', id: 'place-4' });
    const off = apply(s, { type: 'toggleWorking' });
    expect(workingStatus(off, 'hard-4')).toBe(false);
    expect(eligibilityError(off, 'buy-4')).toBeNull();
    expect(roll(off, [3, 3])).toBe(off);
    const rollable = apply(off, { type: 'place', id: 'field' });
    expect(roll(rollable, [3, 3]).workingOverride).toBe(false);
    expect(workingStatus(off, 'lay-4')).toBe(false);
    expect(workingStatus(off, 'pass-odds')).toBe(false);
    expect(workingStatus(funded(), 'lay-4')).toBe(true);
    expect(workingStatus(roll(rollable, [3, 3]), 'lay-4')).toBe(true);
    expect(off.wagers).toEqual(s.wagers);
  });
  it('returns Place/Buy to their automatic OFF default after seven-out without changing Hardways', () => {
    const s = roll(apply(basis(), { type: 'toggleWorking' }), [3,3]);
    expect(workingStatus(s, 'place-4')).toBe(true);
    const out = roll(s, [3,4]);
    expect(workingStatus(out, 'place-4')).toBe(false);
    expect(workingStatus(out, 'hard-4')).toBe(false);
    expect(out.workingOverride).toBeNull();
  });
});

describe('Dem Bonez lifecycle and accounting', () => {
  it('places all three independently and supports undo before rolling', () => {
    const s = bonusReady();
    expect(s.wagers).toMatchObject({ 'bonus-small': 1, 'bonus-all': 1, 'bonus-tall': 1 });
    const next = apply(s, { type: 'clear' });
    expect(next.wagers['bonus-tall']).toBeUndefined();
    expect(next.credits).toBe(s.credits + 1);
  });
  it('locks entries after a non-seven and retains locked wagers when clearing', () => {
    const s = roll(bonusReady(), [1, 1]);
    expect(s.bonus.open).toBe(false);
    expect(eligibilityError(s, 'bonus-small')).not.toBeNull();
    const next = apply(s, { type: 'clear' });
    expect(next.wagers).toEqual({ 'bonus-small': 1, 'bonus-all': 1, 'bonus-tall': 1 });
    expect(next.credits).toBe(s.credits + 5);
  });
  it('tracks unique numbers in any order, pays once, and retains unrelated wagers', () => {
    const start = bonusReady();
    const low: DicePair[] = [[3, 3], [1, 1], [2, 2], [1, 2], [3, 3], [2, 3]];
    let s = low.reduce(roll, start);
    expect(s.bonus.seen.sort((a,b) => a-b)).toEqual([2,3,4,5,6]);
    expect(s.wagers['bonus-small']).toBeUndefined();
    expect(s.credits).toBe(start.credits + 1 + RULES.allTallSmall.small);
    expect(s.bonusNet).toBe(RULES.allTallSmall.small);
    const same = roll(s, [2,3]);
    expect(same.credits).toBe(s.credits);
    const high: DicePair[] = [[4,4], [4,5], [5,5], [5,6], [6,6]];
    s = high.reduce((current, dice) => {
      if (!current.wagers['lay-10']) current = apply(current, { type: 'selectChip', amount: 5 }, { type: 'place', id: 'lay-10' });
      return roll(current, dice);
    }, same);
    expect(s.wagers).toEqual({ 'lay-10': 5 });
    expect(s.bonusNet).toBe(RULES.allTallSmall.small + RULES.allTallSmall.all + RULES.allTallSmall.tall);
    expect(s.pocket + s.credits + wagerTotal(s.wagers)).toBe(100 + s.bonusNet + s.independentNet + s.roundingNet);

  });
  it('any seven loses unresolved bonus bets, resets progress and settles working Lay', () => {
    const start = roll(bonusReady(), [1,1]);
    const s = roll(start, [3,4]);
    expect(s.bonus).toEqual({ open: true, seen: [] });
    expect(s.wagers).toEqual({});
    expect(s.bonusNet).toBe(-3);
    expect(s.credits).toBe(start.credits + 7.38);
    expect(eligibilityError(s, 'bonus-small')).toBeNull();

  });
});

describe('Roll history', () => {
  it('appends only completed rolls newest-first', () => {
    const s = roll(roll(basis(), [3,3]), [3,4]);
    expect(s.history).toEqual([{ total: 7, pointBefore: 6 }, { total: 6, pointBefore: null }]);
    expect(roll(initialState(), [1,1]).history).toEqual([]);
  });
  it('limits stored rolls and computes navigation boundaries', () => {
    let history: RollRecord[] = [];
    for (let i = 0; i < RULES.history.capacity + 10; i++) history = appendRoll(history, i % 11 + 2, null);
    expect(history.length).toBe(RULES.history.capacity);
    expect(maxHistoryOffset(4)).toBe(0);
    expect(maxHistoryOffset(history.length)).toBe(RULES.history.capacity - RULES.history.visible);
  });
});
