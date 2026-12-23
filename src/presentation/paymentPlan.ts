import type { BetId } from '../game/bets';
import { TOKEN_UNITS, tokenUnits } from '../game/tokens';
import type { FinalizedRoll } from '../game/settlement/winningReturn';

export interface Payment {
  id: BetId;
  stake: number;
  profit: number;
  refund: boolean;
}

/** Allocate the already-posted aggregate cents for display only. The engine
 * remains the sole authority for settlement and rounding. Largest remainders
 * receive the remaining cents in deterministic ledger order. */
export function paymentPlan(settlement: FinalizedRoll): Payment[] {
  const winners = settlement.entries.filter(entry => entry.outcome === 'win');
  const amounts = winners.map(entry => {
    const unitsPerCent = TOKEN_UNITS / 100;
    const units = tokenUnits(entry.profit);
    return { cents: Math.floor(units / unitsPerCent), remainder: units % unitsPerCent };
  });
  const returnedCents = winners.reduce((sum, entry) => sum + Math.round(entry.returnedStake * 100), 0);
  let remaining = Math.round(settlement.postedWin * 100) - returnedCents
    - amounts.reduce((sum, amount) => sum + amount.cents, 0);
  const order = amounts.map((amount, index) => ({ ...amount, index }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const item of order) {
    if (remaining <= 0) break;
    amounts[item.index].cents++;
    remaining--;
  }
  return [
    ...winners.map((entry, index) => ({
      id: entry.id, stake: entry.returnedStake, profit: amounts[index].cents / 100, refund: false,
    })),
    ...settlement.entries.filter(entry => entry.outcome === 'push').map(entry => ({
      id: entry.id, stake: entry.returnedStake, profit: 0, refund: true,
    })),
  ];
}
