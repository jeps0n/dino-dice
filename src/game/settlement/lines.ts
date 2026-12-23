import type { Wagers } from '../bets';
import { HOUSE_RULES, type Point } from '../gameConfig';
import { createSettlement, type SettlementLedger, type WagerOutcome } from './ledger';

export const LINE_IDS = ['pass', 'dont-pass'] as const;
export const LINE_ODDS_IDS = ['pass-odds', 'dont-pass-odds'] as const;
export type LineId = typeof LINE_IDS[number];
export type LineOutcome = WagerOutcome;

/** Interblock regular Craps §2.2–2.3: classify against the pre-roll point. */
export function lineOutcome(id: LineId, point: Point | null, total: number): LineOutcome {
  if (point !== null) {
    if (total === point) return id === 'pass' ? 'win' : 'lose';
    if (total === 7) return id === 'pass' ? 'lose' : 'win';
    return 'pending';
  }
  if (total === 7 || total === 11) return id === 'pass' ? 'win' : 'lose';
  if (total === 2 || total === 3) return id === 'pass' ? 'lose' : 'win';
  if (total === 12) return id === 'pass' ? 'lose' : 'push';
  return 'pending';
}

/** Resolve each flat line stake once. Other wager families are untouched. */
export function resolveLines(wagers: Wagers, point: Point | null, total: number) {
  const ledger = createSettlement(wagers);
  settleFlatLines(ledger, wagers, point, total);
  return ledger.result();
}

export function settleFlatLines(ledger: SettlementLedger, wagers: Wagers, point: Point | null, total: number) {
  for (const id of LINE_IDS) {
    const stake = wagers[id] ?? 0;
    const outcome = lineOutcome(id, point, total);
    ledger.settle(id, outcome, stake * HOUSE_RULES.linePayout);
  }
}
