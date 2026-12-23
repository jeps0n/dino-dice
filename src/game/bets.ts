import { HOP_IDS, type HopId } from './hops';
import { POINTS, type Point } from './gameConfig';

export type NumberBetKind = 'place' | 'buy' | 'lay';
export type NumberBetId = `${NumberBetKind}-${Point}`;
export type LineBetId = 'pass' | 'dont-pass' | 'come' | 'dont-come' | 'field';
export type TravelKind = 'come' | 'dont-come';
export type TravelBetId = `${TravelKind}-${Point}`;
export type TravelOddsId = `${TravelBetId}-odds`;
export type OddsBetId = 'pass-odds' | 'dont-pass-odds' | TravelOddsId;
export const travelBet = (kind: TravelKind, point: Point): TravelBetId => `${kind}-${point}`;
export const travelOdds = (kind: TravelKind, point: Point): TravelOddsId => `${travelBet(kind, point)}-odds`;
export const TRAVEL_IDS = POINTS.flatMap(point => (['come', 'dont-come'] as const).map(kind => travelBet(kind, point)));
export const TRAVEL_ODDS_IDS = POINTS.flatMap(point => (['come', 'dont-come'] as const).map(kind => travelOdds(kind, point)));
export const isTravelBet = (id: BetId): id is TravelBetId => TRAVEL_IDS.some(bet => bet === id);
export const isOddsBet = (id: BetId): id is OddsBetId => id.endsWith('-odds');

export const ALWAYS_WORKING_IDS = ['field', 'big-6', 'big-8'] as const;
export const BONUS_IDS = ['bonus-small', 'bonus-all', 'bonus-tall'] as const;
export type BonusBetId = typeof BONUS_IDS[number];
export const HARDWAY_IDS = ['hard-4', 'hard-6', 'hard-8', 'hard-10'] as const;
export const ONE_ROLL_IDS = ['horn', 'horn-2', 'horn-3', 'horn-11', 'horn-12',
  'c-and-e', 'any-craps', 'any-seven'] as const;
export type OneRollId = typeof ONE_ROLL_IDS[number];
export type HardwayId = typeof HARDWAY_IDS[number];
export const PROP_IDS = [...HARDWAY_IDS, ...ONE_ROLL_IDS, 'big-6', 'big-8'] as const;
export type PropositionId = typeof PROP_IDS[number];
export type BetId = NumberBetId | LineBetId | TravelBetId | OddsBetId | BonusBetId | PropositionId | HopId;

export function numberBet(kind: NumberBetKind, point: Point): NumberBetId {
  return `${kind}-${point}`;
}

export const BET_IDS: readonly BetId[] = [
  ...POINTS.flatMap(point => (['place', 'buy', 'lay'] as const).map(kind => numberBet(kind, point))),
  'pass', 'dont-pass', 'come', 'dont-come', 'field', 'pass-odds', 'dont-pass-odds',
  ...BONUS_IDS, ...PROP_IDS, ...HOP_IDS, ...TRAVEL_IDS, ...TRAVEL_ODDS_IDS,
];
export const isBonusBet = (id: BetId): id is BonusBetId => BONUS_IDS.some(bet => bet === id);
export const isDarkSideBet = (id: BetId): boolean =>
  id.startsWith('lay-') || id === 'dont-pass' || id.startsWith('dont-come') || id === 'dont-pass-odds';

export type Wagers = Partial<Record<BetId, number>>;
/** Committed positions include OFF and locked stakes; neither changes ownership. */
export function occupiedBetIds(wagers: Wagers, ids: readonly BetId[] = BET_IDS): BetId[] {
  return ids.filter(id => (wagers[id] ?? 0) > 0);
}

export const wagerTotal = (wagers: Wagers) =>
  Object.values(wagers).reduce((sum, value) => sum + (value ?? 0), 0);

export type WagerFamily = 'passLine' | 'dontPass' | 'come' | 'dontCome' | 'odds'
  | 'place' | 'buy' | 'lay' | 'field' | 'big6' | 'big8' | 'hardways'
  | 'propositions' | 'hop' | 'bonus';

export function wagerFamily(id: BetId): WagerFamily {
  if (isOddsBet(id)) return 'odds';
  if (id === 'pass') return 'passLine';
  if (id === 'dont-pass') return 'dontPass';
  if (id === 'come' || id.startsWith('come-')) return 'come';
  if (id === 'dont-come' || id.startsWith('dont-come-')) return 'dontCome';
  if (id.startsWith('place-')) return 'place';
  if (id.startsWith('buy-')) return 'buy';
  if (id.startsWith('lay-')) return 'lay';
  if (id === 'field') return 'field';
  if (id === 'big-6') return 'big6';
  if (id === 'big-8') return 'big8';
  if (id.startsWith('hard-')) return 'hardways';
  if (id.startsWith('hop-')) return 'hop';
  if (isBonusBet(id)) return 'bonus';
  return 'propositions';
}
