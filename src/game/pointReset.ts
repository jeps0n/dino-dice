import { wagerTotal } from './bets';
import type { GameState } from './state';

/** An OFF wager still occupies the table and prevents resetting the point. */
export function canResetPoint(state: GameState): boolean {
  return state.point !== null && wagerTotal(state.wagers) === 0;
}
