import { describe, expect, it } from 'vitest';
import { BET_IDS, numberBet, travelBet, travelOdds, wagerTotal, type Wagers } from '../../src/game/bets';
import { POINTS, type Point } from '../../src/game/gameConfig';
import type { DicePair } from '../../src/game/dice';
import { initialState, transition, type GameState } from '../../src/game/state';
import { numberedProfit } from '../../src/game/payouts';
import { maximumPotentialReturn } from '../../src/game/maximumProfit';
import { maximumWager } from '../../src/game/wagerLimits';
import { postTokens, tokenUnits } from '../../src/game/tokens';
import { paymentPlan } from '../../src/presentation/paymentPlan';
import { playerFeedback } from '../../src/presentation/playerFeedback';
import { newOddsOffers } from '../../src/game/oddsOffers';

const diceFor: Record<Point, DicePair> = { 4: [2, 2], 5: [2, 3], 6: [3, 3], 8: [4, 4], 9: [4, 5], 10: [5, 5] };
const sides = ['come', 'dont-come'] as const;
const funded = (wagers: Wagers, extra: Partial<GameState> = {}): GameState => ({
  ...initialState(), pocket: 0, credits: 10000 - wagerTotal(wagers), wagers, point: 4, ...extra,
});
const roll = (before: GameState, dice: DicePair) => transition(before, { type: 'roll', dice });

function reconcile(before: GameState, after: GameState) {
  const settlement = after.lastSettlement!;
  expect(after.credits).toBe(postTokens(before.credits + settlement.postedReturn));
  expect(tokenUnits(after.credits + wagerTotal(after.wagers) - before.credits - wagerTotal(before.wagers)))
    .toBe(tokenUnits(settlement.exactNet + settlement.roundingAdjustment));
  expect(tokenUnits(paymentPlan(settlement).reduce((sum, item) => sum + item.stake + item.profit, 0)))
    .toBe(tokenUnits(settlement.postedReturn));
  expect(after.lastWin).toBe(settlement.postedWin);
  expect(after.lastRoll.winningReturn).toBe(settlement.postedWin);
  expect(new Set(settlement.entries.map(entry => entry.id)).size).toBe(settlement.entries.length);
}

describe('Place return on new contract travel', () => {
  const matrix = sides.flatMap(kind => POINTS.flatMap(point =>
    [null, true, false].map(override => ({ kind, point, override }))));
  it.each(matrix)('$kind to $point with working override $override', ({ kind, point, override }) => {
    const id = numberBet('place', point);
    const other = numberBet('place', point === 6 ? 8 : 6);
    const before = funded({ [kind]: 5, [id]: 1, [other]: 2 }, { workingOverride: override });
    const result = roll(before, diceFor[point]);
    const after = result.state;
    const working = override !== false;
    const profit = working ? postTokens(numberedProfit('place', 1, point).grossProfit) : 0;
    const expectedMessage = `Place bet returned as ${kind === 'come' ? 'Come' : "Don't Come"} bet moves to ${point}.`;
    expect(after.wagers).toEqual({ [travelBet(kind, point)]: 5, [other]: 2 });
    expect(after.lastSettlement?.entries).toEqual([expect.objectContaining({
      id, outcome: working ? 'win' : 'push', returnedStake: 1, keptStake: 0, lostStake: 0,
      placeReturn: { kind, point }, commission: 0,
    })]);
    expect(after.lastWin).toBe(working ? postTokens(1 + profit) : 0);
    expect(after.lastSettlement?.pushRefund).toBe(working ? 0 : 1);
    expect(paymentPlan(after.lastSettlement!)).toEqual([{ id, stake: 1, profit, refund: !working }]);
    expect(playerFeedback(result, false)).toEqual({ text: expectedMessage, tone: 'guidance' });
    expect(newOddsOffers(before, after)).toEqual([{ id: travelOdds(kind, point), point, base: 5 }]);
    expect(newOddsOffers(before, after, false)).toEqual([]);
    reconcile(before, after);
  });

  it.each(sides)('replaces %s on a number after resolving its prior contract and odds', kind => {
    const before = funded({ [kind]: 5, [travelBet(kind, 6)]: 3, [travelOdds(kind, 6)]: 6, 'place-6': 5, 'big-6': 1, 'hard-6': 1 });
    const result = roll(before, [3, 3]);
    const after = result.state;
    expect(after.wagers).toEqual({ [travelBet(kind, 6)]: 5, 'big-6': 1, 'hard-6': 1 });
    expect(after.lastSettlement?.entries).toHaveLength(5);
    expect(after.lastSettlement?.entries.filter(entry => entry.placeReturn)).toHaveLength(1);
    expect(after.lastSettlement?.entries.find(entry => entry.id === travelBet(kind, 6))?.outcome)
      .toBe(kind === 'come' ? 'win' : 'lose');
    reconcile(before, after);
  });

  it.each(sides)('does not return an unrelated Place when %s travels elsewhere or resolves', kind => {
    for (const dice of [[4, 4], [3, 4], [6, 6], [1, 1], [5, 6]] as const) {
      for (const workingOverride of [true, false]) {
        const before = funded({ [kind]: 5, 'place-6': 5 }, { workingOverride });
        const after = roll(before, dice).state;
        expect(after.wagers['place-6']).toBe(workingOverride && dice[0] + dice[1] === 7 ? undefined : 5);
        expect(after.lastSettlement?.entries.some(entry => entry.placeReturn)).toBe(false);
        reconcile(before, after);
      }
    }
  });

  it.each(sides)('allows a new Place with an existing %s contract without repeating the courtesy', kind => {
    const first = roll(funded({ [kind]: 5, 'place-6': 5 }), [3, 3]).state;
    const reestablished = transition(first, { type: 'place', id: 'place-6' }).state;
    expect(reestablished.wagers['place-6']).toBe(1);
    const result = roll(reestablished, [3, 3]);
    expect(result.state.wagers['place-6']).toBe(1);
    expect(result.state.lastSettlement?.entries.find(entry => entry.id === 'place-6')).toMatchObject({
      outcome: 'win', returnedStake: 0, keptStake: 1,
    });
    expect(result.state.lastSettlement?.entries.some(entry => entry.placeReturn)).toBe(false);
    reconcile(reestablished, result.state);
  });

  it('returns an OFF stake with unrelated wins without including it in the win total', () => {
    const before = funded({ 'dont-come': 5, 'place-6': 5, 'big-6': 3 }, { workingOverride: false });
    const result = roll(before, [3, 3]);
    expect(result.state.lastSettlement).toMatchObject({ postedWin: 3, pushRefund: 5, postedReturn: 8 });
    expect(result.state.wagers['big-6']).toBe(3);
    reconcile(before, result.state);
  });

  it('does not change other winning policies or create a return if there is no Place', () => {
    const before = funded({ come: 5, 'buy-6': 5, 'big-6': 1, 'hard-6': 1 });
    const result = roll(before, [3, 3]);
    expect(result.state.wagers).toEqual({ 'come-6': 5, 'big-6': 1, 'hard-6': 1 });
    expect(result.message).toBe('');
    expect(result.state.lastSettlement?.entries.some(entry => entry.placeReturn)).toBe(false);
    reconcile(before, result.state);
  });

  it.each(sides)('includes the returned stake in the conditional MAX WIN for %s', kind => {
    for (const point of POINTS) {
      const id = numberBet('place', point);
      const pending = funded({ [kind]: 5 });
      const ordinary = funded({ [travelBet(kind, point)]: 5 });
      const maximum = maximumWager(pending, id);
      expect(maximumPotentialReturn(pending, id))
        .toBe(postTokens(maximumPotentialReturn(ordinary, id) + maximum));
      const before = funded({ [kind]: 5, [id]: maximum });
      const result = roll(before, diceFor[point]);
      expect(result.state.lastWin).toBe(maximumPotentialReturn(pending, id));
      reconcile(before, result.state);
    }
  });
});

describe('Courtesy isolation', () => {
  it('settles coexisting Place and Buy wins independently when Come travels', () => {
    const before = funded({ come: 3, 'place-6': 1, 'buy-6': 1 });
    const after = roll(before, [3, 3]).state;
    expect(after.wagers).toEqual({ 'come-6': 3 });
    expect(after.lastSettlement?.entries).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'place-6', returnedStake: 1, placeReturn: { kind: 'come', point: 6 } }),
      expect.objectContaining({ id: 'buy-6', returnedStake: 1, commission: .05 }),
    ]));
    expect(after.lastSettlement?.entries.filter(entry => entry.placeReturn)).toHaveLength(1);
    expect(after.lastWin).toBe(4.32);
    reconcile(before, after);
  });

  it('does not change any non-Place maximum return while an entry contract awaits travel', () => {
    const prior = funded({ pass: 5, 'come-9': 5, 'dont-come-8': 5 });
    for (const side of sides) {
      const pending = { ...prior, wagers: { ...prior.wagers, [side]: 5 } };
      for (const id of BET_IDS.filter(id => !id.startsWith('place-'))) {
        expect(maximumPotentialReturn(pending, id), id).toBe(maximumPotentialReturn(prior, id));
      }
    }
  });
});
