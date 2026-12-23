import { describe, expect, it } from 'vitest';
import { completedRollMetrics, isAttractState } from '../../src/game/rollMetrics';
import { initialState, transition } from '../../src/game/state';
import { createSettlement } from '../../src/game/settlement/ledger';
import { winningReturn, finalizeRoll } from '../../src/game/settlement/winningReturn';
import { settlementMessage, tokenPhrase, joinStatusMessages } from '../../src/game/statusMessages';
import { animatedWinningAmount, WIN_TIMING } from '../../src/presentation/winTiming';

describe('Attract eligibility', () => {
  it('is active on a fresh unfunded session, independent of pocket balance', () => {
    expect(isAttractState(initialState())).toBe(true);
    const emptyPocket = { ...initialState(), pocket: 0 };
    expect(isAttractState(emptyPocket)).toBe(true);
  });

  it('does not obscure a funded game, an OFF wager, or a locked contract', () => {
    expect(isAttractState({ ...initialState(), credits: 1 })).toBe(false);
    expect(isAttractState({ ...initialState(), wagers: { 'place-4': 1 } })).toBe(false);
    const locked = { ...initialState(), point: 6 as const, wagers: { pass: 3 } };
    expect(isAttractState(locked)).toBe(false);
    expect(isAttractState(initialState(), true)).toBe(false);
  });
});

describe('Completed roll metrics', () => {
  it('snapshots working stakes only and leaves them unchanged after new placements or transfers', () => {
    const state = { ...initialState(), credits: 90, wagers: { pass: 3, 'place-4': 5, field: 2 } };
    const rolled = transition(state, { type: 'roll', dice: [5, 6] }).state;
    expect(rolled.lastRoll).toEqual({ workingBet: 5, winningReturn: 7 });
    const placed = transition(rolled, { type: 'place', id: 'field' }).state;
    expect(placed.lastRoll).toEqual(rolled.lastRoll);
    expect(transition(placed, { type: 'pocket' }).state.lastRoll).toEqual(rolled.lastRoll);
  });

  it('does not change the snapshot for an invalid roll', () => {
    const state = { ...initialState(), lastRoll: { workingBet: 3, winningReturn: 2 } };
    expect(transition(state, { type: 'roll', dice: [1, 1] }).state).toBe(state);
  });

  it('counts all settled wins equally for Last Win and the live announcement', () => {
    const ledger = createSettlement({ pass: 3, 'come-6-odds': 1, 'bonus-small': 1, 'dont-come-8': 2 });
    ledger.settle('pass', 'win', 3);
    ledger.settle('come-6-odds', 'win', 1.2);
    ledger.settle('bonus-small', 'win', 30);
    ledger.settle('dont-come-8', 'push', 0);
    const entries = ledger.result().entries;
    expect(winningReturn(entries)).toBe(36.2);
    expect(completedRollMetrics(7, finalizeRoll(entries))).toEqual({ workingBet: 7, winningReturn: 36.2 });
  });

  it('resets Last Win to zero on the next valid non-winning roll', () => {
    const state = { ...initialState(), wagers: { pass: 3 }, credits: 97 };
    const win = transition(state, { type: 'roll', dice: [5, 6] }).state;
    const loss = transition(win, { type: 'roll', dice: [1, 1] }).state;
    expect(loss.lastRoll).toEqual({ workingBet: 3, winningReturn: 0 });
  });
});

describe('Shared messages and presentation timing', () => {
  it('formats singular, plural, fractional and empty status fragments consistently', () => {
    expect(tokenPhrase(1)).toBe('1.00 token');
    expect(tokenPhrase(1 / 3)).toBe('0.33 tokens');
    const ledger = createSettlement({ field: 1 });
    ledger.settle('field', 'win', 1);
    expect(settlementMessage('Field', ledger.result().entries[0])).toBe('Field wins 1.00 token.');
    expect(joinStatusMessages(['Point made.', '', 'Field wins.'])).toBe('Point made. Field wins.');
  });

  it('uses bounded monotonic count-up without changing the final return', () => {
    expect(animatedWinningAmount(12, -1)).toBe(0);
    expect(animatedWinningAmount(12, WIN_TIMING.countMs / 2)).toBeGreaterThan(0);
    expect(animatedWinningAmount(12, WIN_TIMING.countMs / 2)).toBeLessThan(12);
    expect(animatedWinningAmount(12, WIN_TIMING.countMs)).toBe(12);
    expect(animatedWinningAmount(12, WIN_TIMING.countMs * 2)).toBe(12);
  });
});
