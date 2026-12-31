import { isOddsBet, isTravelBet, travelBet, travelOdds, type BetId, type OddsBetId } from './bets';
import { HOUSE_RULES, POINTS, type Point } from './gameConfig';
import type { OddsContractFamily } from './wagerLimitConfig';
import { pointPrerequisite, wagerLabel } from './statusMessages';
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
  if (isTravelBet(id)) {
    const label = id.startsWith('dont-') ? 'Don’t Come' : 'Come';
    if ((state.wagers[id] ?? 0) > 0) return `${label} bets cannot be increased once they travel.`;
    if (HOUSE_RULES.placement.requirePointForCome && state.point === null) return pointPrerequisite(`${label} bets`);
    return `${label} bets travel from the ${label.toUpperCase()} area.`;
  }
  if (isOddsBet(id)) {
    const parent = oddsParent(id, state.point);
    const base = parent ? state.wagers[parent.id] ?? 0 : 0;
    if (!parent) return pointPrerequisite(wagerLabel(id));
    if (!base) {
      const label = wagerLabel(parent.family);
      return parent.family === 'pass' || parent.family === 'dont-pass'
        ? `${label} Odds require a ${label} bet.`
        : `${label} Odds on ${parent.point} require a ${label} bet on ${parent.point}.`;
    }
  }
  return null;
}

