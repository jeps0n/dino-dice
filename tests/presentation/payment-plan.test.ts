import { describe, expect, it } from 'vitest';
import { createSettlement } from '../../src/game/settlement/ledger';
import { finalizeRoll } from '../../src/game/settlement/winningReturn';
import { paymentPlan } from '../../src/presentation/paymentPlan';
import { createRollPresentation, displayedBalance, collectionTiming } from '../../src/presentation/rollPresentation';
import { WIN_DURATION, winningScale, animatedWinningAmount } from '../../src/presentation/winTiming';
import { initialState, transition } from '../../src/game/state';

describe('Ledger-driven settlement presentation', () => {
  it('represents KEEP profit, GIVE stake and profit, push refunds and no losses', () => {
    const ledger = createSettlement({ 'place-6': 1, 'buy-8': 1, 'dont-pass': 1, field: 1 });
    ledger.settle('place-6', 'win', 7 / 6);
    ledger.settle('buy-8', 'win', 6 / 5, undefined, .05);
    ledger.settle('dont-pass', 'push', 0);
    ledger.settle('field', 'lose', 0);
    const result = finalizeRoll(ledger.result().entries);
    const plan = paymentPlan(result);
    expect(plan).toEqual([
      { id: 'place-6', stake: 0, profit: 1.17, refund: false },
      { id: 'buy-8', stake: 1, profit: 1.15, refund: false },
      { id: 'dont-pass', stake: 1, profit: 0, refund: true },
    ]);
    expect(Math.round(plan.reduce((sum, entry) => sum + entry.stake + entry.profit, 0) * 100))
      .toBe(Math.round(result.postedReturn * 100));
  });

  it('allocates one rounding cent across simultaneous fractional payments', () => {
    const ledger = createSettlement({ 'lay-5': 1, 'lay-9': 1 });
    for (const id of ['lay-5', 'lay-9'] as const) ledger.settle(id, 'win', 2/3, undefined, 1/30);
    const result = finalizeRoll(ledger.result().entries);
    expect(paymentPlan(result).map(entry => entry.profit)).toEqual([.64, .63]);
    expect(result.postedWin).toBe(3.27);
  });

  it('keeps the meter stationary until collection and posts the exact final amount', () => {
    const previous = { ...initialState(), credits: 97, wagers: { field: 3 } };
    const next = transition(previous, { type: 'roll', dice: [4, 5] }).state;
    const presentation = createRollPresentation(previous, next, null)!;
    expect(next.credits).toBe(103);
    expect(displayedBalance(presentation, 0)).toBe(97);
    expect(displayedBalance(presentation, 3350)).toBe(97);
    expect(displayedBalance(presentation, 4000)).toBeGreaterThan(97);
    expect(displayedBalance(presentation, WIN_DURATION)).toBe(103);
  });

  it('grows, counts, holds and shrinks in 4400ms', () => {
    expect(WIN_DURATION).toBe(4400);
    expect(winningScale(0)).toBe(1);
    expect(winningScale(400)).toBe(2.2);
    expect(winningScale(4000)).toBe(2.2);
    expect(winningScale(4200)).toBeCloseTo(1.3);
    expect(winningScale(4400)).toBe(1);
    expect(animatedWinningAmount(20, 2500)).toBe(20);
  });
});

describe('Payment allocation edge cases', () => {
  it('awards a rounding cent to the largest remainder rather than the first entry', () => {
    const ledger = createSettlement({ 'lay-5': 1, 'place-6': 1 });
    ledger.settle('lay-5', 'win', 2 / 3, undefined, 1 / 30);
    ledger.settle('place-6', 'win', 7 / 6);
    const result = finalizeRoll(ledger.result().entries);
    expect(paymentPlan(result)).toEqual([
      { id: 'lay-5', stake: 1, profit: .63, refund: false },
      { id: 'place-6', stake: 0, profit: 1.17, refund: false },
    ]);
    expect(result.postedReturn).toBe(2.80);
  });

  it('uses the refund-only timeline and collects an OFF courtesy stake without a win count', () => {
    const previous = { ...initialState(), point: 6 as const, credits: 92, pocket: 0,
      wagers: { 'dont-come': 3, 'place-8': 5 }, workingOverride: false };
    const next = transition(previous, { type: 'roll', dice: [4, 4] }).state;
    const presentation = createRollPresentation(previous, next, null)!;
    expect(presentation).toMatchObject({ win: 0, duration: 1400,
      payments: [{ id: 'place-8', stake: 5, profit: 0, refund: true }] });
    expect(collectionTiming(presentation)).toEqual({ start: 450, end: 1000 });
    expect(displayedBalance(presentation, 1000)).toBe(92);
    expect(displayedBalance(presentation, 1200)).toBeGreaterThan(92);
    expect(displayedBalance(presentation, 1400)).toBe(97);
  });

  it('does not create a payment animation after a loss-only roll', () => {
    const previous = { ...initialState(), credits: 97, wagers: { field: 3 } };
    const next = transition(previous, { type: 'roll', dice: [3, 3] }).state;
    expect(next.lastSettlement?.postedReturn).toBe(0);
    expect(createRollPresentation(previous, next, null)).toBeNull();
  });
});
