import { isBonusBet, isOddsBet, isTravelBet, type BetId, ONE_ROLL_IDS } from './bets';
import { HOUSE_RULES, POINTS } from './gameConfig';
import { oddsParent } from './contracts';
import { HOP_PAIRS, hopId, hopPayout } from './hops';
import { numberedProfit, specialtyPayout, trueOddsProfit } from './payouts';
import { fieldProfitMultiplier } from './settlement/independent';
import { bonusPayout } from './settlement/bonus';
import { propositionProfitMultiplier } from './settlement/specialty';
import type { GameState } from './state';
import { maximumWager } from './wagerLimits';
import { postTokens } from './tokens';
import { wagerFamily, winningStakePolicy } from './settlement/winningPolicy';

/** Informational net profit at the configured stake limit, not a separate
 * settlement cap. The same paytables and commission math drive settlement. */
export function maximumPotentialProfit(state: GameState, id: BetId): number {
  const stake = maximumWager(state, id);
  if (isOddsBet(id)) {
    const parent = oddsParent(id, state.point);
    return parent ? trueOddsProfit(stake, parent.point, parent.dark) : 0;
  }
  if (isBonusBet(id)) {
    return stake * bonusPayout(id);
  }
  for (const kind of ['place', 'buy', 'lay'] as const) {
    const point = POINTS.find(point => id === `${kind}-${point}`);
    if (point !== undefined) {
      const { grossProfit, commission } = numberedProfit(kind, stake, point);
      return grossProfit - commission;
    }
  }
  const pair = HOP_PAIRS.find(pair => hopId(pair) === id);
  if (pair) return stake * hopPayout(pair);
  const proposition = ONE_ROLL_IDS.find(wager => wager === id);
  if (proposition) {
    const multipliers = Array.from({ length: 11 }, (_, i) => propositionProfitMultiplier(proposition, i + 2) ?? 0);
    return stake * Math.max(...multipliers);
  }
  const specialty = specialtyPayout(id);
  if (specialty !== undefined) return stake * specialty;
  if (id === 'field') return stake * Math.max(...HOUSE_RULES.field.winningTotals.map(fieldProfitMultiplier), 0);
  if (id === 'big-6' || id === 'big-8') return stake * HOUSE_RULES.big.payout;
  if (isTravelBet(id) || ['pass', 'dont-pass', 'come', 'dont-come'].includes(id)) {
    return stake * HOUSE_RULES.linePayout;
  }
  return 0;
}

/** Maximum credited win: a retained stake is not part of the payout. */
export function maximumPotentialReturn(state: GameState, id: BetId): number {
  const family = wagerFamily(id);
  // A winning Place stake returns while a new entry contract awaits travel.
  // Existing numbered contracts alone do not change the return.
  const courtesy = family === 'place' && ((state.wagers.come ?? 0) > 0 || (state.wagers['dont-come'] ?? 0) > 0);
  const returnedStake = courtesy || winningStakePolicy[family] === 'give' ? maximumWager(state, id) : 0;
  return postTokens(returnedStake + maximumPotentialProfit(state, id));
}
