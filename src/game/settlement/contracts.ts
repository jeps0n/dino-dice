import { travelMessage } from '../statusMessages';
import { isOddsBet, isTravelBet, travelBet, type BetId, type Wagers, type TravelKind } from '../bets';
import { HOUSE_RULES, POINTS, type Point } from '../gameConfig';
import { lineOutcome, settleFlatLines, type LineId, type LineOutcome } from './lines';
import type { GameState } from '../state';
import { isWorkingWager } from '../workingState';
import { trueOddsProfit } from '../payouts';
import { createSettlement } from './ledger';

import { oddsParent } from '../contracts';
export { oddsParent, contractEligibility } from '../contracts';

/** The existing configured cap is retained. True odds are ratios of the six
 * ways to roll seven to the ways to roll the established point. */
export function oddsProfit(stake: number, point: Point, dark: boolean): number {
  return trueOddsProfit(stake, point, dark);
}

export interface ContractArrival {
  kind: TravelKind;
  point: Point;
}

export function resolveContracts(state: GameState, total: number) {
  const ledger = createSettlement(state.wagers);
  const next: Wagers = ledger.wagers;
  settleFlatLines(ledger, state.wagers, state.point, total);

  function settle(id: BetId, outcome: LineOutcome, profit?: number) {
    const stake = state.wagers[id] ?? 0;
    ledger.settle(id, outcome, profit ?? stake * HOUSE_RULES.linePayout);
  }

  // Resolve established contracts and accompanying odds against the PRE-roll
  // state. New entry wagers travel only after all old stakes are resolved.
  for (const [id, stake] of Object.entries(state.wagers) as [BetId, number][]) {
    if (!stake) continue;
    if (isTravelBet(id)) {
      const point = POINTS.find(p => id.endsWith(`-${p}`))!;
      const side: LineId = id.startsWith('dont-') ? 'dont-pass' : 'pass';
      settle(id, lineOutcome(side, point, total));
    } else if (isOddsBet(id)) {
      const parent = oddsParent(id, state.point);
      if (!parent || !state.wagers[parent.id]) { settle(id, 'push'); continue; }
      const outcome = lineOutcome(parent.dark ? 'dont-pass' : 'pass', parent.point, total);
      const off = !isWorkingWager(state, id);
      // No orphaned odds: an OFF stake returns if its parent terminates.
      // Interblock §3.2 also removes explicitly disabled odds on point re-establishment.
      const reestablished = state.point === null && POINTS.some(p => p === total);
      if (off && (outcome !== 'pending' || (state.oddsWorkingOverride === false && reestablished))) settle(id, 'push');
      else if (!off) settle(id, outcome, oddsProfit(stake, parent.point, parent.dark));
    }
  }
  let arrival: ContractArrival | null = null;
  for (const kind of ['come', 'dont-come'] as const) {
    const amount = state.wagers[kind] ?? 0;
    if (!amount) continue;
    const result = lineOutcome(kind === 'come' ? 'pass' : 'dont-pass', null, total);
    const point = POINTS.find(p => p === total);
    if (point !== undefined) {
      delete next[kind];
      const target = travelBet(kind, point);
      next[target] = (next[target] ?? 0) + amount;
      arrival = { kind, point };
      ledger.messages.push(travelMessage(kind, point));
    } else settle(kind, result);
  }
  return { ...ledger.result(), arrival };
}
