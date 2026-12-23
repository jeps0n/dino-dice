import type { GameState } from './state';
import { wagerTotal } from './bets';
import { normalizeTokens } from './tokens';
import type { FinalizedRoll } from './settlement/winningReturn';

export interface RollMetrics {
  workingBet: number;
  winningReturn: number;
}

export function completedRollMetrics(workingBet: number, settlement: FinalizedRoll): RollMetrics {
  return {
    workingBet: normalizeTokens(workingBet),
    winningReturn: settlement.postedWin,
  };
}

/** Committed stakes keep the table available, even if every stake is OFF. */
export function isAttractState(state: Pick<GameState, 'credits' | 'wagers'>, rolling = false): boolean {
  return !rolling && state.credits === 0 && wagerTotal(state.wagers) === 0;
}
