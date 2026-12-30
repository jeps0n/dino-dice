import type { BetId } from './bets';
import type { Point } from './gameConfig';
import { NUMBER_PAYOUTS } from './numberPayoutConfig';

export type OddsContractFamily = 'pass' | 'dont-pass' | 'come' | 'dont-come';
export const DEFAULT_MINIMUM_WAGER = 1;
export const NUMBER_LIMIT_BASE = 200;

function layStakeLimit(point: Point): number {
  const [profit, stake] = NUMBER_PAYOUTS[point].trueOdds;
  return NUMBER_LIMIT_BASE * profit / stake;
}

/** Whole-token position caps. Odds mirror Buy and Lay unless overridden. */
export const WAGER_LIMITS: Partial<Record<BetId, { minimum?: number; maximum?: number }>> = {
  pass: { maximum: 200 },
  'dont-pass': { maximum: 200 },
  come: { maximum: 200 },
  'dont-come': { maximum: 200 },
  'come-4': { maximum: 200 },
  'come-5': { maximum: 200 },
  'come-6': { maximum: 200 },
  'come-8': { maximum: 200 },
  'come-9': { maximum: 200 },
  'come-10': { maximum: 200 },
  'dont-come-4': { maximum: 200 },
  'dont-come-5': { maximum: 200 },
  'dont-come-6': { maximum: 200 },
  'dont-come-8': { maximum: 200 },
  'dont-come-9': { maximum: 200 },
  'dont-come-10': { maximum: 200 },
  'place-4': { maximum: 200 },
  'place-5': { maximum: 200 },
  'place-6': { maximum: 240 },
  'place-8': { maximum: 240 },
  'place-9': { maximum: 200 },
  'place-10': { maximum: 200 },
  'buy-4': { maximum: NUMBER_LIMIT_BASE },
  'buy-5': { maximum: NUMBER_LIMIT_BASE },
  'buy-6': { maximum: NUMBER_LIMIT_BASE },
  'buy-8': { maximum: NUMBER_LIMIT_BASE },
  'buy-9': { maximum: NUMBER_LIMIT_BASE },
  'buy-10': { maximum: NUMBER_LIMIT_BASE },
  'lay-4': { maximum: layStakeLimit(4) },
  'lay-5': { maximum: layStakeLimit(5) },
  'lay-6': { maximum: layStakeLimit(6) },
  'lay-8': { maximum: layStakeLimit(8) },
  'lay-9': { maximum: layStakeLimit(9) },
  'lay-10': { maximum: layStakeLimit(10) },
  field: { maximum: 200 },
  'big-6': { maximum: 200 },
  'big-8': { maximum: 200 },
  'hard-4': { maximum: 50 },
  'hard-6': { maximum: 50 },
  'hard-8': { maximum: 50 },
  'hard-10': { maximum: 50 },
  'any-seven': { maximum: 50 },
  'any-craps': { maximum: 50 },
  'c-and-e': { maximum: 50 },
  horn: { minimum: 4, maximum: 100 },
  'horn-2': { maximum: 25 },
  'horn-3': { maximum: 25 },
  'horn-11': { maximum: 25 },
  'horn-12': { maximum: 25 },
  'hop-1-3': { maximum: 25 },
  'hop-1-4': { maximum: 25 },
  'hop-1-5': { maximum: 25 },
  'hop-1-6': { maximum: 25 },
  'hop-2-2': { maximum: 25 },
  'hop-2-3': { maximum: 25 },
  'hop-2-4': { maximum: 25 },
  'hop-2-5': { maximum: 25 },
  'hop-2-6': { maximum: 25 },
  'hop-3-3': { maximum: 25 },
  'hop-3-4': { maximum: 25 },
  'hop-3-5': { maximum: 25 },
  'hop-3-6': { maximum: 25 },
  'hop-4-4': { maximum: 25 },
  'hop-4-5': { maximum: 25 },
  'hop-4-6': { maximum: 25 },
  'hop-5-5': { maximum: 25 },
  'bonus-small': { maximum: 50 },
  'bonus-all': { maximum: 25 },
  'bonus-tall': { maximum: 50 },
};

