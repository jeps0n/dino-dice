import type { SettlementEntry } from './ledger';
import { normalizeTokens, postTokens } from '../tokens';
import type { WagerFamily } from './winningPolicy';

/** Exact gross transfers, excluding pushes and lost stakes. */
export function winningReturn(
  entries: readonly SettlementEntry[],
  families: readonly WagerFamily[] | null = null,
): number {
  return normalizeTokens(entries.reduce((total, entry) => {
    if (entry.outcome !== 'win' || (families !== null && !families.includes(entry.family))) return total;
    return total + entry.profit + entry.returnedStake;
  }, 0));
}

export function finalizeRoll(entries: readonly SettlementEntry[]) {
  const exactWinningReturn = winningReturn(entries);
  const postedWin = postTokens(exactWinningReturn);
  const pushRefund = normalizeTokens(entries.reduce((sum, entry) =>
    sum + (entry.outcome === 'push' ? entry.returnedStake : 0), 0));

  return {
    entries,
    exactWinningReturn,
    postedWin,
    pushRefund,
    postedReturn: postTokens(postedWin + pushRefund),
    commission: normalizeTokens(entries.reduce((sum, entry) => sum + entry.commission, 0)),
    roundingAdjustment: normalizeTokens(postedWin - exactWinningReturn),
    exactNet: normalizeTokens(entries.reduce((sum, entry) => sum + entry.profit - entry.lostStake, 0)),
  };
}

export type FinalizedRoll = ReturnType<typeof finalizeRoll>;
