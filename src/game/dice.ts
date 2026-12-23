import { POINTS, type Point } from './gameConfig';

export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;
export type DicePair = readonly [DieFace, DieFace];

export const isDieFace = (value: unknown): value is DieFace =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 6;

export function isDicePair(value: unknown): value is DicePair {
  return Array.isArray(value) && value.length === 2 && value.every(isDieFace);
}

export function rollDice(random: () => number = Math.random): DicePair {
  const die = () => (1 + Math.floor(random() * 6)) as DieFace;
  return [die(), die()];
}

export function diceTotal(dice: DicePair): number {
  return dice[0] + dice[1];
}

export interface PointResult {
  point: Point | null;
  message: string;
}

/** Only the table point changes. Wager settlement is intentionally separate. */
export function resolvePoint(point: Point | null, total: number): PointResult {
  if (point === null) {
    const nextPoint = POINTS.find(number => number === total);
    if (nextPoint !== undefined) {
      return { point: nextPoint, message: `Point established: ${nextPoint}.` };
    }
    return { point: null, message: total === 7 || total === 11 ? 'Natural. Come-out roll.' : 'Craps. Come-out roll.' };
  }
  if (total === point) return { point: null, message: 'Point made. Come-out roll.' };
  if (total === 7) return { point: null, message: 'Seven-out. Come-out roll.' };
  return { point, message: `Point remains ${point}.` };
}
