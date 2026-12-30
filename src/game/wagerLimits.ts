import { isOddsBet, numberBet, type BetId } from './bets';
import { oddsParent } from './contracts';
import { HOUSE_RULES } from './gameConfig';
import type { GameState } from './state';

import { WAGER_LIMITS } from './wagerLimitConfig';
export { WAGER_LIMITS } from './wagerLimitConfig';

export function minimumWager(id: BetId): number {
  return WAGER_LIMITS[id]?.minimum ?? HOUSE_RULES.minimumWager;
}

export function maximumWager(state: GameState, id: BetId): number {
  const configured = WAGER_LIMITS[id]?.maximum ?? Infinity;
  if (!isOddsBet(id)) return configured;
  const parent = oddsParent(id, state.point);
  if (!parent) return 0;
  const reference = numberBet(parent.dark ? 'lay' : 'buy', parent.point);
  return Math.min(configured, WAGER_LIMITS[reference]!.maximum!);
}
