import { HOUSE_RULES, type Point } from './gameConfig';

export type PointBeforeRoll = Point | null;
export interface RollRecord {
  total: number;
  pointBefore: PointBeforeRoll;
}
export interface PointResetRecord {
  kind: 'reset-point';
  pointBefore: Point;
}
export type HistoryRecord = RollRecord | PointResetRecord;
export type RollTone = 'blue' | 'red' | 'neutral';
export const isRollRecord = (record: HistoryRecord | undefined): record is RollRecord => !!record && 'total' in record;
export const appendPointReset = (history: readonly HistoryRecord[], pointBefore: Point): HistoryRecord[] =>
  [{ kind: 'reset-point' as const, pointBefore }, ...history].slice(0, HOUSE_RULES.history.capacity);
export type RollAnnouncement = 'WINNER' | 'CRAPS' | 'OUT' | null;

export function appendRoll(history: readonly RollRecord[], total: number, pointBefore: PointBeforeRoll): RollRecord[];
export function appendRoll(history: readonly HistoryRecord[], total: number, pointBefore: PointBeforeRoll): HistoryRecord[];
export function appendRoll(history: readonly HistoryRecord[], total: number, pointBefore: PointBeforeRoll): HistoryRecord[] {
  return [{ total, pointBefore }, ...history].slice(0, HOUSE_RULES.history.capacity);
}

export function rollTone(record: HistoryRecord): RollTone | 'reset' {
  if (!isRollRecord(record)) return 'reset';
  const { total, pointBefore } = record;
  if (pointBefore === null) return HOUSE_RULES.history.blueComeOut.some(value => total === value) ? 'blue' : 'neutral';
  return total === HOUSE_RULES.history.sevenOut ? 'red' : total === pointBefore ? 'blue' : 'neutral';
}

export function rollAnnouncement(record: HistoryRecord | undefined): RollAnnouncement {
  if (!isRollRecord(record)) return null;
  if (record.pointBefore === null) {
    if (record.total === 7 || record.total === 11) return 'WINNER';
    if (record.total === 2 || record.total === 3 || record.total === 12) return 'CRAPS';
    return null;
  }
  if (record.total === HOUSE_RULES.history.sevenOut) return 'OUT';
  return record.total === record.pointBefore ? 'WINNER' : null;
}

export const maxHistoryOffset = (count: number, visible = HOUSE_RULES.history.visible): number =>
  Math.max(0, count - visible);

export function nextHistoryOffset(offset: number, count: number, direction: -1 | 1): number {
  const max = maxHistoryOffset(count);
  const advance = HOUSE_RULES.history.advance;
  // A short final page reverses to the same preceding window.
  if (direction === -1 && offset === max && max % advance) return max - max % advance;
  return Math.max(0, Math.min(max, offset + direction * advance));
}
