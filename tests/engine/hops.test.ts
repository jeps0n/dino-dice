import { describe, expect, it } from 'vitest';
import { HOP_IDS, HOP_ROWS, hopId, hopPayout } from '../../src/game/hops';
import { BET_IDS, wagerTotal, type Wagers } from '../../src/game/bets';
import { initialState, transition, type Action, type GameState } from '../../src/game/state';
import { workingStatus, workingWagerTotal } from '../../src/game/workingState';
import { placementError, validateRoll } from '../../src/game/rules';
import { tokenUnits } from '../../src/game/tokens';
import type { DicePair, DieFace } from '../../src/game/dice';

const apply = (state: GameState, ...actions: Action[]) =>
  actions.reduce((current, action) => transition(current, action).state, state);
const funded = (wagers: Wagers = {}): GameState => ({
  ...initialState(), pocket: 0, credits: 100 - wagerTotal(wagers), wagers,
});
const pairs: DicePair[] = [];
for (let a = 1; a <= 6; a++) {
  for (let b = 1; b <= 6; b++) pairs.push([a as DieFace, b as DieFace]);
}

describe('Exact-combination wagers', () => {
  it('defines the 17 nonduplicated combinations in the approved row order', () => {
    expect(HOP_ROWS.map(row => [...row].map(hopId))).toEqual([
      ['hop-1-6', 'hop-2-5', 'hop-3-4'],
      ['hop-3-3', 'hop-5-5'], ['hop-4-4', 'hop-2-2'],
      ['hop-1-3', 'hop-4-6'], ['hop-1-4', 'hop-3-6'],
      ['hop-2-3', 'hop-4-5'], ['hop-1-5', 'hop-2-6'],
      ['hop-2-4', 'hop-3-5'],
    ]);
    expect(new Set(HOP_IDS).size).toBe(17);
    expect(HOP_IDS.every(id => BET_IDS.includes(id))).toBe(true);
  });

  it.each(pairs)('settles every combination on physical dice %i / %i', (a, b) => {
    const wagers = Object.fromEntries(HOP_IDS.map(id => [id, 1]));
    const state = { ...funded(wagers), workingOverride: false, hardWorkingOverride: false };
    const next = apply(state, { type: 'roll', dice: [a, b] });
    const expected = `hop-${Math.min(a,b)}-${Math.max(a,b)}`;
    const winner = HOP_IDS.find(id => id === expected);
    const profit = winner ? a === b ? 30 : 15 : 0;
    expect(next.wagers).toEqual(winner ? { [winner]: 1 } : {});
    expect(next.lastRoll).toEqual({ workingBet: 17, winningReturn: profit });
    expect(next.credits).toBe(83 + profit);
    expect(next.lastSettlement?.entries).toHaveLength(17);
    expect(next.lastSettlement?.entries.every(entry => entry.family === 'hop')).toBe(true);
    expect(tokenUnits(next.credits + wagerTotal(next.wagers)))
      .toBe(tokenUnits(100 + next.independentNet + next.roundingNet));
  });

  it('uses the same payouts, working status and removal rules in both phases', () => {
    for (const point of [null, 8] as const) {
      let state: GameState = { ...funded(), point };
      for (const id of HOP_IDS) {
        expect(placementError(state, id)).toBeNull();
        expect(workingStatus(state, id)).toBe(true);
        state = apply(state, { type: 'place', id });
      }
      state = apply(state, { type: 'toggleWorking' });
      expect(workingWagerTotal(state, HOP_IDS)).toBe(17);
      expect(apply(state, { type: 'clear' }).credits).toBe(84);
      expect(apply(state, { type: 'pocket' }).pocket).toBe(100);
    }
    expect(hopPayout([3,3])).toBe(30);
    expect(hopPayout([3,4])).toBe(15);
  });

  it('combines exact HOP, Buy commission and Field returns in the same ledger', () => {
    const state = { ...funded({ 'hop-3-5': 1, 'buy-8': 1, 'big-8': 1, 'lay-9': 1 }), point: 6 as const };
    const next = apply(state, { type: 'roll', dice: [5,3] });
    expect(next.lastWin).toBe(18.15);
    expect(next.wagers).toEqual({ 'hop-3-5': 1, 'big-8': 1, 'lay-9': 1 });
    expect(next.credits).toBe(114.15);
    expect(next.lastSettlement?.commission).toBe(.05);
  });
});

describe('Wager minimums and locked-only exception', () => {
  it('requires four total on HORN but allows a one-token increase and independent components', () => {
    const state = funded({ 'horn-2': 1, 'horn-3': 1, 'horn-11': 1, 'horn-12': 1 });
    expect(placementError(state, 'horn')).toBeNull();
    const partial = apply(state, { type: 'place', id: 'horn' });
    expect(partial.wagers.horn).toBe(1);
    expect(validateRoll(partial)).toMatchObject({ valid: false, insufficientWagers: [{ id: 'horn', amount: 1, minimum: 4 }] });
    const placed = apply(state, { type: 'selectChip', amount: 5 }, { type: 'place', id: 'horn' });
    expect(placed.wagers.horn).toBe(5);
    const increased = apply(placed, { type: 'selectChip', amount: 1 }, { type: 'place', id: 'horn' });
    expect(increased.wagers.horn).toBe(6);
    expect(apply(increased, { type: 'clear' }).wagers.horn).toBe(5);
    expect(apply(placed, { type: 'clear' }).wagers.horn).toBeUndefined();
  });

  it.each([
    [{ pass: 1 }, true],
    [{ 'come-6': 1 }, true],
    [{ 'bonus-small': 1 }, true],
    [{ pass: 1, 'bonus-small': 1 }, true],
    [{ pass: 1, 'buy-8': 1 }, false],
    [{ pass: 1, 'hop-3-4': 1 }, false],
    [{ pass: 1, 'pass-odds': 1 }, false],
    [{ 'dont-pass': 1 }, false],
    [{ 'dont-come-8': 1 }, false],
    [{ pass: 1, 'buy-8': 2 }, true],
  ] as const)('applies the minimum based on actual removal locks: %j', (wagers, expected) => {
    const state = { ...funded(wagers), point: 6 as const, bonus: { open: false, seen: [6] } };
    expect(validateRoll(state).valid).toBe(expected);
  });

  it('an OFF removable stake does not block the exception and can still be cleared', () => {
    const state = { ...funded({ pass: 1, 'buy-8': 5 }), point: 6 as const, workingOverride: false };
    expect(validateRoll(state)).toMatchObject({ committedTotal: 6, workingTotal: 1, valid: true });
    const cleared = apply(state, { type: 'clear' });
    expect(validateRoll(cleared)).toMatchObject({ committedTotal: 1, workingTotal: 1, valid: true });
    expect(apply(cleared, { type: 'roll', dice: [3,3] }).lastWin).toBe(1);
  });

  it('bonus entry closes on the first non-seven and a seven immediately reopens it', () => {
    const state = funded({ 'bonus-small': 3 });
    const seven = apply(state, { type: 'roll', dice: [3,4] });
    expect(seven.bonus.open).toBe(true);
    const entered = apply(state, { type: 'roll', dice: [2,2] });
    expect(entered.bonus.open).toBe(false);
    expect(placementError(entered, 'bonus-tall')).not.toBeNull();
    expect(apply(entered, { type: 'roll', dice: [3,4] }).bonus.open).toBe(true);
  });
});
