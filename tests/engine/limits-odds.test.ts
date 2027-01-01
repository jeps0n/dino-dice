import { describe, expect, it } from 'vitest';
import { BET_IDS, isOddsBet, isTravelBet, wagerTotal } from '../../src/game/bets';
import { WAGER_LIMITS, maximumWager, minimumWager } from '../../src/game/wagerLimits';
import { transition, initialState, type GameState } from '../../src/game/state';
import { validateRoll, amountPlacementError } from '../../src/game/rules';
import { newOddsOffers, oddsChoices } from '../../src/game/oddsOffers';
import { maximumPotentialProfit } from '../../src/game/maximumProfit';
import { payoutDiscLabel } from '../../src/presentation/payoutLabels';

const funded = (extra: Partial<GameState> = {}): GameState =>
  ({ ...initialState(), credits: 10000, pocket: 0, ...extra });

describe('Position limits', () => {
  it.each(BET_IDS.filter(id => !isOddsBet(id)))('has a whole-token minimum and finite maximum for %s', id => {
    const maximum = WAGER_LIMITS[id]?.maximum;
    expect(Number.isSafeInteger(maximum)).toBe(true);
    expect(maximum!).toBeGreaterThanOrEqual(minimumWager(id));
  });

  it.each(BET_IDS.filter(id => !isOddsBet(id) && !isTravelBet(id)))('rejects a token above %s maximum without debiting', id => {
    const state = funded({
      point: id === 'come' || id === 'dont-come' ? 6 : null,
      wagers: { [id]: WAGER_LIMITS[id]!.maximum! - 1 },
    });
    const atLimit = transition(state, { type: 'place', id }).state;
    expect(atLimit.credits).toBe(state.credits - 1);
    expect(atLimit.wagers[id]).toBe(WAGER_LIMITS[id]!.maximum);
    const rejected = transition(atLimit, { type: 'place', id });
    expect(rejected.state).toBe(atLimit);
    expect(rejected.message).toContain('The maximum');
  });

  it('distinguishes PLACE 6/8 from BUY 6/8; only approved denominations remain supported', () => {
    expect(maximumWager(funded(), 'place-6')).toBe(240);
    expect(maximumWager(funded(), 'buy-6')).toBe(200);
    const state = transition(funded({ chip: 100 }), { type: 'place', id: 'buy-6' }).state;
    expect(state.wagers['buy-6']).toBe(100);
    expect(state.credits).toBe(9900);
  });

  it('derives profit estimates from the same commission, composite and true-odds rules', () => {
    const state = funded();
    expect(maximumPotentialProfit(state, 'place-6')).toBe(280);
    expect(maximumPotentialProfit(state, 'buy-6')).toBe(230);
    expect(maximumPotentialProfit(state, 'lay-10')).toBe(190);
    expect(maximumPotentialProfit(state, 'horn')).toBe(675);
    expect(maximumPotentialProfit(state, 'bonus-all')).toBe(3875);
    expect(maximumPotentialProfit(funded({ point: 4, wagers: { pass: 3 } }), 'pass-odds')).toBe(400);
  });

  it('does not treat the HORN minimum as a denomination or allow rolling an incomplete HORN', () => {
    const next = transition(funded({ wagers: { field: 3 } }), { type: 'place', id: 'horn' }).state;
    expect(next.wagers.horn).toBe(1);
    expect(validateRoll(next).valid).toBe(false);
  });

  it('preserves a grandfathered traveled contract over its configured limit', () => {
    const state = funded({ point: 6, wagers: { 'dont-come-9': 501 } });
    expect(validateRoll(state).valid).toBe(true);
  });
});

describe('Odds conveniences', () => {
  it.each(['pass', 'dont-pass'] as const)('offers odds when %s establishes a point', id => {
    const before = funded({ wagers: { [id]: 3 } });
    const after = transition(before, { type: 'roll', dice: [3, 3] }).state;
    const [offer] = newOddsOffers(before, after);
    expect(offer).toEqual({ id: id + '-odds', point: 6, base: 3 });
    expect(oddsChoices(after, offer).map(choice => choice.amount)).toEqual([3, 6, 9]);
  });

  it.each(['come', 'dont-come'] as const)('offers odds when %s travels', id => {
    const before = funded({ point: 8, wagers: { [id]: 3 } });
    const after = transition(before, { type: 'roll', dice: [4, 5] }).state;
    expect(newOddsOffers(before, after)).toEqual([{ id: id + '-9-odds', point: 9, base: 3 }]);
  });

  it('does not offer odds on an unchanged contract, push, or rejected roll', () => {
    for (const [before, dice] of [
      [funded({ point: 6, wagers: { pass: 3 } }), [4, 5]],
      [funded({ wagers: { 'dont-pass': 3 } }), [6, 6]],
      [funded({ wagers: { pass: 1 } }), [3, 3]],
    ] as const) {
      expect(newOddsOffers(before, transition(before, { type: 'roll', dice }).state)).toEqual([]);
    }
  });

  it('revalidates choices against actual funds and leaves the selected denomination alone', () => {
    const state = funded({ point: 6, wagers: { pass: 3 }, credits: 6, chip: 100 });
    const choices = oddsChoices(state, { id: 'pass-odds', point: 6, base: 3 });
    expect(choices.map(choice => !!choice.error)).toEqual([false, false, true]);
    const result = transition(state, { type: 'place-odds', id: 'pass-odds', amount: 6 }).state;
    expect(result.chip).toBe(100);
    expect(result.credits).toBe(0);
    expect(result.wagers['pass-odds']).toBe(6);
    expect(result.credits + wagerTotal(result.wagers)).toBe(state.credits + wagerTotal(state.wagers));
    expect(transition(result, { type: 'clear' }).state.credits).toBe(6);
  });

  it('shares the odds cap and refuses invalid or non-odds shortcut amounts', () => {
    const state = funded({ point: 6, wagers: { pass: 3, 'pass-odds': 197 } });
    expect(amountPlacementError(state, 'pass-odds', 3)).toBeNull();
    for (const amount of [4, 0, -1, 1.5, NaN, Infinity]) {
      expect(transition(state, { type: 'place-odds', id: 'pass-odds', amount }).state).toBe(state);
    }
    expect(transition(state, { type: 'place-odds', id: 'field', amount: 3 }).state).toBe(state);
    expect(oddsChoices(state, { id: 'pass-odds', point: 6, base: 3 }).map(choice => !!choice.error)).toEqual([false, true, true]);
  });
});

describe('Payment disc formatting', () => {
  it.each([[1, '1'], [500, '500'], [.63, '.63'], [.05, '.05'], [9.2, '9.20'], [1200.55, '1200.55']])('formats %s as %s', (amount, label) => {
    expect(payoutDiscLabel(amount)).toBe(label);
  });
});

describe('Odds offer revalidation', () => {
  it('rejects an offer from an earlier point even with a funded new line contract', () => {
    const old = funded({ point: 6, wagers: { pass: 3 } });
    const offer = { id: 'pass-odds', point: 6, base: 3 } as const;
    expect(oddsChoices(old, offer).every(choice => !choice.error)).toBe(true);
    const current = funded({ point: 8, wagers: { pass: 3 } });
    expect(oddsChoices(current, offer).map(choice => choice.error))
      .toEqual(Array(3).fill('Contract no longer available.'));
  });

  it('rejects all multipliers if the removable parent no longer covers the offered base', () => {
    const offer = { id: 'dont-come-9-odds', point: 9, base: 3 } as const;
    const original = funded({ point: 6, wagers: { 'dont-come-9': 3 } });
    expect(oddsChoices(original, offer).every(choice => !choice.error)).toBe(true);
    const reduced = funded({ point: 6, wagers: { 'dont-come-9': 2 } });
    expect(oddsChoices(reduced, offer).map(choice => choice.error))
      .toEqual(Array(3).fill('Contract no longer available.'));
  });

  it('disables larger multipliers at the aggregate table limit despite sufficient credits', () => {
    const state = funded({ point: 6, wagers: {
      pass: 1, 'lay-4': 400, 'lay-10': 400, 'lay-5': 300, 'lay-9': 300,
      'buy-6': 200, 'buy-8': 200, 'place-6': 240, 'place-8': 240,
      field: 200, 'big-6': 200, 'big-8': 200, 'hard-6': 50, 'hard-8': 50, 'hard-4': 18,
    } });
    expect(wagerTotal(state.wagers)).toBe(2999);
    const choices = oddsChoices(state, { id: 'pass-odds', point: 6, base: 1 });
    expect(choices.map(choice => choice.error)).toEqual([
      null, 'The maximum table commitment is 3,000 tokens.', 'The maximum table commitment is 3,000 tokens.',
    ]);
    const placed = transition(state, { type: 'place-odds', id: 'pass-odds', amount: 1 }).state;
    expect(wagerTotal(placed.wagers)).toBe(3000);
    expect(placed.credits).toBe(state.credits - 1);
  });
});
