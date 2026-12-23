import type { Wagers } from '../bets';
import { HOUSE_RULES } from '../gameConfig';
import { createSettlement, type WagerOutcome } from './ledger';

export { ALWAYS_WORKING_IDS } from '../bets';

export function fieldProfitMultiplier(total: number): number {
  const field = HOUSE_RULES.field;
  if (!field.winningTotals.some(number => number === total)) return 0;
  if (total === 2) return field.two;
  if (total === 12) return field.twelve;
  return field.other;
}

export function resolveIndependentWagers(wagers: Wagers, total: number) {
  const ledger = createSettlement(wagers);
  const fieldMultiplier = fieldProfitMultiplier(total);
  ledger.settle('field', fieldMultiplier ? 'win' : 'lose',
    (wagers.field ?? 0) * fieldMultiplier);

  for (const target of [6, 8] as const) {
    const id = `big-${target}` as const;
    const outcome: WagerOutcome = total === target ? 'win' : total === 7 ? 'lose' : 'pending';
    ledger.settle(id, outcome, (wagers[id] ?? 0) * HOUSE_RULES.big.payout);
  }

  return ledger.result();
}
