import { paymentPlan } from '../../src/presentation/paymentPlan';
import { describe, expect, it } from 'vitest';
import { BET_IDS, numberBet, wagerTotal, type Wagers } from '../../src/game/bets';
import { POINTS, type Point } from '../../src/game/gameConfig';
import { type DicePair } from '../../src/game/dice';
import { initialState, transition, type GameState } from '../../src/game/state';
import { validateRoll } from '../../src/game/rules';
import { normalizeTokens, postTokens, tokenUnits } from '../../src/game/tokens';
import { workingStatus } from '../../src/game/workingState';
import { resolveNumberedWagers } from '../../src/game/settlement/numbered';
import { wagerFamily, winningStakePolicy } from '../../src/game/settlement/winningPolicy';

const funded = (wagers: Wagers, point: Point | null = null): GameState => ({
  ...initialState(), pocket: 0, credits: 100 - wagerTotal(wagers), wagers, point,
});

const roll = (state: GameState, dice: DicePair) => transition(state, { type: 'roll', dice }).state;

function reconcile(state: GameState, starting = 100) {
  expect(tokenUnits(state.credits + state.pocket + wagerTotal(state.wagers))).toBe(
    tokenUnits(starting) + tokenUnits(state.lineNet) + tokenUnits(state.independentNet) +
    tokenUnits(state.bonusNet) + tokenUnits(state.roundingNet),
  );
  expect(state.credits).toBe(postTokens(state.credits));
  expect(state.pocket).toBe(postTokens(state.pocket));
  expect(state.credits).toBeGreaterThanOrEqual(0);
  expect(state.pocket).toBeGreaterThanOrEqual(0);
  if (!state.lastSettlement) return;
  const settlement = state.lastSettlement;
  expect(state.lastWin).toBe(settlement.postedWin);
  const transfers = paymentPlan(settlement);
  expect(tokenUnits(transfers.reduce((sum, payment) => sum + payment.stake + payment.profit, 0)))
    .toBe(tokenUnits(settlement.postedReturn));
  expect(state.lastRoll.winningReturn).toBe(settlement.postedWin);
  expect(tokenUnits(settlement.exactWinningReturn + settlement.roundingAdjustment)).toBe(tokenUnits(settlement.postedWin));
  expect(Math.abs(settlement.roundingAdjustment)).toBeLessThanOrEqual(.005);
  expect(settlement.postedReturn).toBe(postTokens(settlement.postedWin + settlement.pushRefund));
  for (const entry of settlement.entries) {
    expect(tokenUnits(entry.profit + entry.commission)).toBe(tokenUnits(entry.grossProfit));
    expect(entry.returnedStake + entry.keptStake + entry.lostStake).toBe(entry.stake);
  }
}

const ratios = [
  [4, 9 / 5, 2, 1 / 2],
  [5, 7 / 5, 3 / 2, 2 / 3],
  [6, 7 / 6, 6 / 5, 5 / 6],
  [8, 7 / 6, 6 / 5, 5 / 6],
  [9, 7 / 5, 3 / 2, 2 / 3],
  [10, 9 / 5, 2, 1 / 2],
] as const;

describe('Numbered wager rule matrix', () => {
  it.each(ratios)('resolves all outcomes, phases and overrides at %i', (point, place, buy, lay) => {
    for (const kind of ['place', 'buy', 'lay'] as const) {
      const id = numberBet(kind, point);
      for (const phase of [null, 6] as const) {
        for (const override of [null, true, false]) {
          const state = {
            ...funded({ [id]: 1 }, phase),
            workingOverride: override,
            layWorkingOverride: override,
          };
          const working = override ?? (kind === 'lay' || phase !== null);
          expect(workingStatus(state, id)).toBe(working);
          for (let total = 2; total <= 12; total++) {
            const result = resolveNumberedWagers(state, state.wagers, total);
            const win = total === (kind === 'lay' ? 7 : point);
            const lose = total === (kind === 'lay' ? point : 7);
            if (!working || !win && !lose) {
              expect(result.entries).toEqual([]);
              expect(result.wagers).toEqual(state.wagers);
              continue;
            }
            const grossProfit = kind === 'place' ? place : kind === 'buy' ? buy : lay;
            const commission = kind === 'place' ? 0 : kind === 'buy' ? .05 : grossProfit * .05;
            expect(result.entries).toHaveLength(1);
            expect(result.entries[0]).toMatchObject({
              id, outcome: win ? 'win' : 'lose',
              grossProfit: win ? normalizeTokens(grossProfit) : 0,
              commission: win ? normalizeTokens(commission) : 0,
              profit: win ? normalizeTokens(grossProfit - commission) : 0,
            });
            expect(result.wagers).toEqual(win && kind === 'place' ? { [id]: 1 } : {});
          }
        }
      }
    }
  });

  it.each([
    [{ 'lay-10': 1, pass: 2 }, [3, 4], 3.48],
    [{ 'lay-10': 2, pass: 1 }, [3, 4], 3.95],
    [{ 'lay-5': 1, 'lay-9': 1, pass: 1 }, [3, 4], 4.27],
    [{ 'lay-4': 1, 'lay-10': 1, pass: 1 }, [3, 4], 3.95],
    [{ 'buy-6': 1, 'place-6': 1, pass: 1 }, [3, 3], 4.32],
  ] as const)('posts net returns once for %j', (wagers, dice, expected) => {
    const state = roll(funded(wagers, (wagers as Wagers)['buy-6'] ? 6 : null), dice);
    expect(state.lastWin).toBe(expected);
    reconcile(state);
  });

  it('does not charge for placement, clearing, pocketing or losses', () => {
    let state = funded({});
    for (const id of ['pass', 'buy-6', 'buy-8'] as const) {
      state = transition(state, { type: 'place', id }).state;
    }
    expect(state.credits).toBe(97);
    state = transition(state, { type: 'toggleWorking' }).state;
    expect(validateRoll(state).valid).toBe(true);
    expect(roll(state, [3, 4]).lastSettlement?.commission).toBe(0);
    expect(transition(state, { type: 'pocket' }).state.pocket).toBe(100);
    state = transition(state, { type: 'clear' }).state;
    expect(state.credits).toBe(98);
    reconcile(state);
  });

  it('aggregates fractional winning returns across families and excludes push refunds', () => {
    const state = roll(funded({ 'lay-5': 1, 'lay-9': 1, 'dont-come-8': 1, 'dont-come-8-odds': 1 }), [3, 4]);
    expect(state.lastWin).toBe(7.10);
    expect(state.lastSettlement?.commission).toBe(normalizeTokens(1 / 15));
    reconcile(state);
    const pushed = roll(funded({ 'dont-pass': 1, field: 2 }), [6, 6]);
    expect(pushed.lastSettlement).toMatchObject({ postedWin: 8, pushRefund: 1, postedReturn: 9 });
    reconcile(pushed);
  });

  it('retains the explicit OFF Lay on the triggering roll, then reactivates on new point or seven', () => {
    for (const dice of [[2, 2], [3, 4]] as const) {
      const before = { ...funded({ 'lay-4': 1, field: 3 }), layWorkingOverride: false };
      const after = roll(before, dice);
      expect(after.wagers['lay-4']).toBe(1);
      expect(workingStatus(after, 'lay-4')).toBe(true);
      expect(after.lastSettlement?.entries.some(entry => entry.id === 'lay-4')).toBe(false);
      reconcile(after);
    }
  });

  it('maps every immutable ID to an explicit keep/give policy', () => {
    expect(new Set(BET_IDS).size).toBe(BET_IDS.length);
    for (const id of BET_IDS) expect(['keep', 'give']).toContain(winningStakePolicy[wagerFamily(id)]);
  });

  it('reconciles a deterministic full-table session covering all 36 ordered dice pairs', () => {
    const faces = [1, 2, 3, 4, 5, 6] as const;
    let state = { ...funded({}), credits: 100000 };
    const exercised = new Set<string>();
    const exercisedIds = new Set<string>();
    let completed = 0;
    for (let round = 0; round < 12; round++) {
      for (const first of faces) for (const second of faces) {
        // Remove unlocked stakes before funding a new diverse set. Preserve
        // live contracts, and use only real placement/eligibility mechanics.
        state = transition(state, { type: 'clear' }).state;
        const offset = (round * 36 + (first - 1) * 6 + second) % BET_IDS.length;
        const order = BET_IDS.slice(offset).concat(BET_IDS.slice(0, offset));
        for (const id of order) {
          if (state.credits < 10) break;
          if (id === 'horn') state = transition(state, { type: 'selectChip', amount: 5 }).state;
          const next = transition(state, { type: 'place', id }).state;
          if (next !== state) {
            exercised.add(wagerFamily(id));
            exercisedIds.add(id);
          }
          state = next;
          if (id === 'horn') state = transition(state, { type: 'selectChip', amount: 1 }).state;
        }
        if (!validateRoll(state).valid) {
          if (state.credits < 3) break;
          for (let n = 0; n < 3; n++) state = transition(state, { type: 'place', id: 'field' }).state;
        }
        if (!validateRoll(state).valid) continue;
        const before = state;
        state = roll(state, [first, second]);
        expect(state.rollSequence).toBe(before.rollSequence + 1);
        expect(state.credits).toBe(postTokens(before.credits + state.lastSettlement!.postedReturn));
        reconcile(state, 100000);
        completed++;
      }
    }
    expect(completed).toBeGreaterThan(100);
    expect(exercised).toEqual(new Set(Object.keys(winningStakePolicy)));
    for (const id of BET_IDS.filter(id => id.startsWith('hop-') || id === 'horn')) {
      expect(exercisedIds.has(id)).toBe(true);
    }
  }, 60000);
});
