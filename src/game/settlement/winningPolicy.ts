import type { WagerFamily } from '../bets';
export { wagerFamily, type WagerFamily } from '../bets';

export type WinningStakePolicy = 'keep' | 'give';

// House configuration: keep credits profit only; give credits stake and profit.
export const winningStakePolicy = {
  passLine: 'keep',
  dontPass: 'keep',
  come: 'give',
  dontCome: 'give',
  odds: 'give',
  place: 'keep',
  buy: 'give',
  lay: 'give',
  field: 'give',
  big6: 'keep',
  big8: 'keep',
  hardways: 'keep',
  propositions: 'keep',
  hop: 'keep',
  bonus: 'give',
} as const satisfies Record<WagerFamily, WinningStakePolicy>;

export type WinningPolicies = Record<WagerFamily, WinningStakePolicy>;

