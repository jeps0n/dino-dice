import { HARDWAY_IDS, ONE_ROLL_IDS, type OneRollId, type Wagers } from '../bets';
import { HOP_PAIRS, hopId, hopPayout, matchesHop } from '../hops';
import { HOUSE_RULES } from '../gameConfig';
import { diceTotal, type DicePair } from '../dice';
import { specialtyPayout } from '../payouts';
import type { GameState } from '../state';
import { isWorkingWager } from '../workingState';
import { createSettlement } from './ledger';

type ComponentId = keyof typeof HOUSE_RULES.propositionTotals;
type CompositeId = keyof typeof HOUSE_RULES.compositePropositions;

/** A winning composite credits its winning component's gross return, less
 * the whole original stake. Component stakes are not independently retained. */
export function propositionProfitMultiplier(id: OneRollId, total: number): number | null {
  const components = HOUSE_RULES.compositePropositions;
  const totals = HOUSE_RULES.propositionTotals;

  const parts: readonly ComponentId[] = id in components
    ? components[id as CompositeId]
    : [id as ComponentId];
  const gross = parts.reduce((sum, part) => {
    const wins = (totals[part] as readonly number[]).includes(total);
    return sum + (wins ? 1 + (specialtyPayout(part) ?? 0) : 0);
  }, 0) / parts.length;

  return gross === 0 ? null : gross - 1;
}

export function resolveSpecialtyWagers(state: GameState, wagers: Wagers, dice: DicePair) {
  const ledger = createSettlement(wagers);
  const total = diceTotal(dice);

  for (const id of HARDWAY_IDS) {
    // Read working status before the point or manual overrides change.
    if (!isWorkingWager(state, id)) continue;
    const target = Number(id.slice(5));
    if (total === target && dice[0] === dice[1]) {
      ledger.settle(id, 'win', (wagers[id] ?? 0) * HOUSE_RULES.specialtyPayouts[id]);
    } else if (total === 7 || total === target) {
      ledger.settle(id, 'lose', 0);
    }
  }

  for (const id of ONE_ROLL_IDS) {
    const multiplier = propositionProfitMultiplier(id, total);
    ledger.settle(id, multiplier === null ? 'lose' : 'win', (wagers[id] ?? 0) * (multiplier ?? 0));
  }

  for (const pair of HOP_PAIRS) {
    const id = hopId(pair);
    const wins = matchesHop(pair, dice);
    ledger.settle(id, wins ? 'win' : 'lose', (wagers[id] ?? 0) * hopPayout(pair));
  }

  return ledger.result();
}
