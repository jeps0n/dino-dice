import { travelOdds, type OddsBetId } from './bets';
import { HOUSE_RULES, POINTS, type Point } from './gameConfig';
import { oddsParent } from './contracts';
import { amountPlacementError } from './rules';
import type { GameState } from './state';
import { isRollRecord } from './history';

export interface OddsOffer {
  id: OddsBetId;
  point: Point;
  base: number;
}

/** A convenience prompt is generated only by a newly established contract. */
export function newOddsOffers(before: GameState, after: GameState, enabled = true): OddsOffer[] {
  if (!enabled) return [];
  const offers: OddsOffer[] = [];
  if (after.rollSequence === before.rollSequence) return offers;
  const record = after.history[0];
  const point = isRollRecord(record) ? POINTS.find(point => point === record.total) : undefined;
  if (before.point === null && after.point !== null) {
    for (const id of ['pass-odds', 'dont-pass-odds'] as const) {
      const parent = oddsParent(id, after.point)!;
      const base = after.wagers[parent.id] ?? 0;
      if (base) offers.push({ id, point: after.point, base });
    }
  }
  if (point !== undefined) {
    for (const kind of ['come', 'dont-come'] as const) {
      const base = before.wagers[kind] ?? 0;
      if (base) offers.push({ id: travelOdds(kind, point), point, base });
    }
  }
  return offers;
}

export function oddsChoices(state: GameState, offer: OddsOffer) {
  return HOUSE_RULES.oddsPrompt.multipliers.map(multiplier => {
    const amount = offer.base * multiplier;
    const parent = oddsParent(offer.id, state.point);
    const error = parent?.point !== offer.point || !parent || (state.wagers[parent.id] ?? 0) < offer.base
      ? 'Contract no longer available.'
      : amountPlacementError(state, offer.id, amount);
    return { multiplier, amount, error };
  });
}
