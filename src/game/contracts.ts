import { isOddsBet, isTravelBet, travelBet, travelOdds, type BetId, type OddsBetId } from './bets';
import { POINTS, type Point } from './gameConfig';
import type { OddsContractFamily } from './wagerLimitConfig';
import type { GameState } from './state';

export interface OddsParent {
  id: BetId;
  family: OddsContractFamily;
  point: Point;
  dark: boolean;
}

/** A traveling stake is keyed by its immutable target, not by the table puck. */
export function oddsParent(id: OddsBetId, tablePoint: Point | null): OddsParent | null {
  if (id === 'pass-odds' || id === 'dont-pass-odds') {
    if (tablePoint === null) return null;
    const family = id === 'pass-odds' ? 'pass' : 'dont-pass';
    return { id: family, family, point: tablePoint, dark: family === 'dont-pass' };
  }
  for (const point of POINTS) {
    for (const kind of ['come', 'dont-come'] as const) {
      if (id === travelOdds(kind, point)) return { id: travelBet(kind, point), family: kind, point, dark: kind === 'dont-come' };
    }
  }
  return null;
}

export function contractEligibility(state: GameState, id: BetId): string | null {
  if (isTravelBet(id)) return 'Place a Come or Don’t Come bet first.';
  if (isOddsBet(id)) {
    const parent = oddsParent(id, state.point);
    const base = parent ? state.wagers[parent.id] ?? 0 : 0;
    if (!parent || !base) return 'Establish a bet before adding odds.';
  }
  return null;
}

