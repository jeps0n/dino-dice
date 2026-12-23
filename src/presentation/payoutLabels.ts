import { formatTokenAmount } from '../game/tokens';

/** Payment discs are secondary to the exact ledger and full winning meter. */
export function payoutDiscLabel(amount: number): string {
  if (Number.isInteger(amount)) return String(amount);
  return formatTokenAmount(amount).replace(/^0\./, '.');
}
