import type { DicePair } from './dice';
import { HOUSE_RULES } from './gameConfig';

/** All eligible unordered combinations, independent of display ordering. */
export const HOP_PAIRS = [
  [1, 3], [1, 4], [1, 5], [1, 6],
  [2, 2], [2, 3], [2, 4], [2, 5], [2, 6],
  [3, 3], [3, 4], [3, 5], [3, 6],
  [4, 4], [4, 5], [4, 6], [5, 5],
] as const satisfies readonly DicePair[];

type HopPair = typeof HOP_PAIRS[number];

export const HOP_ROWS = [
  [[1, 6], [2, 5], [3, 4]],
  [[3, 3], [5, 5]],
  [[4, 4], [2, 2]],
  [[1, 3], [4, 6]],
  [[1, 4], [3, 6]],
  [[2, 3], [4, 5]],
  [[1, 5], [2, 6]],
  [[2, 4], [3, 5]],
] as const satisfies readonly (readonly HopPair[])[];

type PairId<P extends DicePair> = P extends DicePair ? `hop-${P[0]}-${P[1]}` : never;
export type HopId = PairId<HopPair>;

export function hopId(pair: HopPair): HopId {
  return `hop-${pair[0]}-${pair[1]}` as HopId;
}

export const HOP_IDS = HOP_PAIRS.map(hopId);

export function hopPayout(pair: DicePair): number {
  return HOUSE_RULES.hopPayouts[pair[0] === pair[1] ? 'double' : 'mixed'];
}

export function matchesHop(pair: DicePair, dice: DicePair): boolean {
  return (pair[0] === dice[0] && pair[1] === dice[1])
    || (pair[0] === dice[1] && pair[1] === dice[0]);
}
