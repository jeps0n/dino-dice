import { HOUSE_RULES, type Point } from './gameConfig';
import { normalizeTokens } from './tokens';
import type { BetId, NumberBetKind } from './bets';

export function payoutLabel(profitMultiplier: number): string {
  return profitMultiplier > 1 ? `${profitMultiplier} TO 1` : '';
}

export function specialtyPayout(id: BetId): number | undefined {
  const payouts: Partial<Record<BetId, number>> = HOUSE_RULES.specialtyPayouts;
  return payouts[id];
}

export function trueOddsProfit(stake: number, point: Point, dark: boolean): number {
  const [numerator, denominator] = HOUSE_RULES.numberPayouts[point].trueOdds;
  return normalizeTokens(dark ? stake * denominator / numerator : stake * numerator / denominator);
}

export function placeProfit(stake: number, point: Point): number {
  const [numerator, denominator] = HOUSE_RULES.numberPayouts[point].place;
  return normalizeTokens(stake * numerator / denominator);
}

/** Net winning commission policy is shared by settlement and limit previews. */
export function numberedProfit(kind: NumberBetKind, stake: number, point: Point) {
  const grossProfit = kind === 'place'
    ? placeProfit(stake, point)
    : trueOddsProfit(stake, point, kind === 'lay');
  const rule = HOUSE_RULES.commission[kind];
  const commission = rule.rate * (rule.basis === 'stake' ? stake : grossProfit);
  return { grossProfit, commission };
}
