import { HOUSE_RULES } from './gameConfig';

/** Common lattice for cent stakes, true odds, quarter shares and 5% vig.
 * Intermediate values stay exact; only the completed roll is posted in cents. */
export const TOKEN_UNITS = 12000;
const CENT_UNITS = TOKEN_UNITS / 100;

export const tokenUnits = (amount: number): number => Math.round(amount * TOKEN_UNITS);
export const normalizeTokens = (amount: number): number => tokenUnits(amount) / TOKEN_UNITS;

/** Mathematical half-up, using integer ticks rather than binary decimal ties. */
export function postTokens(amount: number): number {
  const units = tokenUnits(amount);
  return Math.floor((units + CENT_UNITS / 2) / CENT_UNITS) / 100;
}

export const formatTokenAmount = (amount: number): string => amount.toFixed(HOUSE_RULES.payoutDecimals);
