import { describe, expect, it } from 'vitest';
import { POINTS, type Point } from '../../src/game/gameConfig';
import { travelBet, travelOdds, type BetId, type OddsBetId, wagerTotal } from '../../src/game/bets';
import { WAGER_LIMITS, type OddsContractFamily } from '../../src/game/wagerLimitConfig';
import { maximumWager } from '../../src/game/wagerLimits';
import { maximumPotentialProfit } from '../../src/game/maximumProfit';
import { trueOddsProfit } from '../../src/game/payouts';
import { oddsParent } from '../../src/game/contracts';
import { oddsChoices } from '../../src/game/oddsOffers';
import { amountPlacementError } from '../../src/game/rules';
import { initialState, transition, type GameState } from '../../src/game/state';
import { HOUSE_RULES } from '../../src/game/gameConfig';

const families: OddsContractFamily[] = ['pass', 'dont-pass', 'come', 'dont-come'];
const targets = families.flatMap(family => POINTS.map(point => ({ family, point })));

function fixture(family: OddsContractFamily, point: Point) {
  const traveling = family === 'come' || family === 'dont-come';
  const base: BetId = traveling ? travelBet(family, point) : family;
  const id: OddsBetId = traveling ? travelOdds(family, point) : family === 'pass' ? 'pass-odds' : 'dont-pass-odds';
  const state: GameState = {
    ...initialState(), pocket: 0, credits: 1000, point: traveling ? null : point, wagers: { [base]: 2 },
  };
  return { id, base, state };
}

describe('Independent odds configuration', () => {
  it.each(targets)('applies $family $point limits to manual and shortcut wagers', ({ family, point }) => {
    const { id, base, state } = fixture(family, point);
    expect(oddsParent(id, state.point)).toMatchObject({ id: base, point, family });
    const maximum = family.startsWith('dont') ? ({4:400,5:300,6:240,8:240,9:300,10:400}[point]) : 200;
    expect(maximumWager(state, id)).toBe(maximum);
    expect(maximumWager({ ...state, wagers: { [base]: 1 } }, id)).toBe(maximum);
    const oldCap = WAGER_LIMITS[id];
    try {
      expect(maximumPotentialProfit(state, id)).toBe(trueOddsProfit(maximum, point, family.startsWith('dont')));
      expect(oddsChoices(state, { id, point, base: 2 }).map(choice => !choice.error)).toEqual([true, true, true]);
      expect(amountPlacementError(state, id, maximum + 1)).not.toBeNull();
      expect(transition(state, { type: 'place-odds', id, amount: maximum + 1 }).state).toBe(state);
      const placed = transition(state, { type: 'place-odds', id, amount: maximum }).state;
      expect(placed.wagers[id]).toBe(maximum);
      expect(placed.credits + wagerTotal(placed.wagers)).toBe(state.credits + wagerTotal(state.wagers));
      expect(transition(placed, { type: 'place', id }).state).toBe(placed);
      WAGER_LIMITS[id] = { maximum: 3 };
      expect(maximumWager(state, id)).toBe(3);
      expect(oddsChoices(state, { id, point, base: 2 }).map(choice => !choice.error)).toEqual([true, false, false]);
    } finally {
      if (oldCap) WAGER_LIMITS[id] = oldCap;
      else delete WAGER_LIMITS[id];
    }
  });

  it.each(targets)('applies both placement override policies to $family $point odds', ({ family, point }) => {
    const { id, state } = fixture(family, point);
    const previous = HOUSE_RULES.working.newWagerOverridePolicy;
    try {
      for (const policy of ['inherit', 'reset']) {
        Object.assign(HOUSE_RULES.working, { newWagerOverridePolicy: policy });
        const manual: GameState = { ...state, workingOverride: false, hardWorkingOverride: false, layWorkingOverride: false, oddsWorkingOverride: false };
        for (const action of [{ type: 'place', id }, { type: 'place-odds', id, amount: 2 }] as const) {
          const next = transition(manual, action).state;
          expect(next.wagers[id]).toBeGreaterThan(0);
          expect(next.oddsWorkingOverride).toBe(policy === 'inherit' ? false : null);
          expect(next.workingOverride).toBe(policy === 'inherit' ? false : null);
        }
      }
    } finally {
      Object.assign(HOUSE_RULES.working, { newWagerOverridePolicy: previous });
    }
  });
});
