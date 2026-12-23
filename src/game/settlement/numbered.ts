import { numberBet, type Wagers } from '../bets';
import { POINTS } from '../gameConfig';
import { numberedProfit } from '../payouts';
import type { GameState } from '../state';
import { isWorkingWager } from '../workingState';
import { createSettlement } from './ledger';

export function resolveNumberedWagers(state: GameState, wagers: Wagers, total: number) {
  const ledger = createSettlement(wagers);

  for (const point of POINTS) {
    for (const kind of ['place', 'buy', 'lay'] as const) {
      const id = numberBet(kind, point);
      const stake = wagers[id] ?? 0;
      if (!stake || !isWorkingWager(state, id)) continue;

      const dark = kind === 'lay';
      const wins = total === (dark ? 7 : point);
      const loses = total === (dark ? point : 7);
      if (!wins && !loses) continue;
      if (loses) {
        ledger.settle(id, 'lose', 0);
        continue;
      }

      const { grossProfit, commission } = numberedProfit(kind, stake, point);
      ledger.settle(id, 'win', grossProfit, undefined, commission);
    }
  }

  return ledger.result();
}
