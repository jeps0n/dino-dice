import type { BetId } from './bets';
import type { Point } from './gameConfig';

export type OddsContractFamily = 'pass' | 'dont-pass' | 'come' | 'dont-come';
export type OddsMultiplierSchedule = Record<OddsContractFamily, Record<Point, number>>;

export const DEFAULT_MINIMUM_WAGER = 1;
/** Provisional stake multiples, independently adjustable by contract and point.
 * Convenience buttons do not define these limits. */
export const ODDS_MULTIPLIERS: OddsMultiplierSchedule = {
  pass:        { 4: 100, 5: 100, 6: 100, 8: 100, 9: 100, 10: 100 },
  'dont-pass': { 4: 100, 5: 100, 6: 100, 8: 100, 9: 100, 10: 100 },
  come:        { 4: 100, 5: 100, 6: 100, 8: 100, 9: 100, 10: 100 },
  'dont-come': { 4: 100, 5: 100, 6: 100, 8: 100, 9: 100, 10: 100 },
};

/** Provisional house limits, in whole tokens. Each position can be changed
 * independently of payout ratios and other positions.
 * Odds retain their separate parent-stake multiplier unless overridden here. */
export const WAGER_LIMITS: Partial<Record<BetId, { minimum?: number; maximum?: number }>> = {
  pass: { maximum: 500 },
  'dont-pass': { maximum: 500 },
  come: { maximum: 500 },
  'dont-come': { maximum: 500 },
  'come-4': { maximum: 500 },
  'come-5': { maximum: 500 },
  'come-6': { maximum: 500 },
  'come-8': { maximum: 500 },
  'come-9': { maximum: 500 },
  'come-10': { maximum: 500 },
  'dont-come-4': { maximum: 500 },
  'dont-come-5': { maximum: 500 },
  'dont-come-6': { maximum: 500 },
  'dont-come-8': { maximum: 500 },
  'dont-come-9': { maximum: 500 },
  'dont-come-10': { maximum: 500 },
  'place-4': { maximum: 500 },
  'place-5': { maximum: 500 },
  'place-6': { maximum: 600 },
  'place-8': { maximum: 600 },
  'place-9': { maximum: 500 },
  'place-10': { maximum: 500 },
  'buy-4': { maximum: 500 },
  'buy-5': { maximum: 500 },
  'buy-6': { maximum: 500 },
  'buy-8': { maximum: 500 },
  'buy-9': { maximum: 500 },
  'buy-10': { maximum: 500 },
  'lay-4': { maximum: 1000 },
  'lay-5': { maximum: 750 },
  'lay-6': { maximum: 600 },
  'lay-8': { maximum: 600 },
  'lay-9': { maximum: 750 },
  'lay-10': { maximum: 1000 },
  field: { maximum: 500 },
  'big-6': { maximum: 500 },
  'big-8': { maximum: 500 },
  'hard-4': { maximum: 140 },
  'hard-6': { maximum: 110 },
  'hard-8': { maximum: 110 },
  'hard-10': { maximum: 140 },
  'any-seven': { maximum: 250 },
  'any-craps': { maximum: 140 },
  'c-and-e': { maximum: 140 },
  horn: { minimum: 4, maximum: 145 },
  'horn-2': { maximum: 30 },
  'horn-3': { maximum: 65 },
  'horn-11': { maximum: 65 },
  'horn-12': { maximum: 30 },
  'hop-1-3': { maximum: 65 },
  'hop-1-4': { maximum: 65 },
  'hop-1-5': { maximum: 65 },
  'hop-1-6': { maximum: 65 },
  'hop-2-2': { maximum: 30 },
  'hop-2-3': { maximum: 65 },
  'hop-2-4': { maximum: 65 },
  'hop-2-5': { maximum: 65 },
  'hop-2-6': { maximum: 65 },
  'hop-3-3': { maximum: 30 },
  'hop-3-4': { maximum: 65 },
  'hop-3-5': { maximum: 65 },
  'hop-3-6': { maximum: 65 },
  'hop-4-4': { maximum: 30 },
  'hop-4-5': { maximum: 65 },
  'hop-4-6': { maximum: 65 },
  'hop-5-5': { maximum: 30 },
  'bonus-small': { maximum: 30 },
  'bonus-all': { maximum: 5 },
  'bonus-tall': { maximum: 30 },
};

