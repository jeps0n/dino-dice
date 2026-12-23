import { describe, expect, it } from 'vitest';
import { POINTS, type Point } from '../../src/game/gameConfig';
import { travelBet, travelOdds, type BetId, type OddsBetId, wagerTotal } from '../../src/game/bets';
import { ODDS_MULTIPLIERS, WAGER_LIMITS, type OddsContractFamily } from '../../src/game/wagerLimitConfig';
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
    expect(maximumWager(state, id)).toBe(200);
    const previous = ODDS_MULTIPLIERS[family][point];
    const oldCap = WAGER_LIMITS[id];
    try {
      ODDS_MULTIPLIERS[family][point] = 2;
      expect(maximumWager(state, id)).toBe(4);
      expect(maximumPotentialProfit(state, id)).toBe(trueOddsProfit(4, point, family.startsWith('dont')));
      expect(oddsChoices(state, { id, point, base: 2 }).map(choice => !choice.error)).toEqual([true, true, false]);
      expect(amountPlacementError(state, id, 5)).not.toBeNull();
      expect(transition(state, { type: 'place-odds', id, amount: 5 }).state).toBe(state);
      expect(transition({ ...state, chip: 5 }, { type: 'place', id }).state.wagers[id]).toBeUndefined();
      const placed = transition(state, { type: 'place-odds', id, amount: 4 }).state;
      expect(placed.wagers[id]).toBe(4);
      expect(placed.credits + wagerTotal(placed.wagers)).toBe(state.credits + wagerTotal(state.wagers));
      expect(transition(placed, { type: 'place', id }).state).toBe(placed);
      WAGER_LIMITS[id] = { maximum: 3 };
      expect(maximumWager(state, id)).toBe(3);
      expect(oddsChoices(state, { id, point, base: 2 }).map(choice => !choice.error)).toEqual([true, false, false]);
      // The other family/point cells do not change.
      for (const other of targets.filter(other => other.family !== family || other.point !== point)) {
        expect(ODDS_MULTIPLIERS[other.family][other.point]).toBe(100);
      }
    } finally {
      ODDS_MULTIPLIERS[family][point] = previous;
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
