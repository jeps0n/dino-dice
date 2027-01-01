import type { GameState } from '../state';
import { diceTotal, type DicePair } from '../dice';
import { normalizeTokens } from '../tokens';
import { resolveContracts } from './contracts';
import { resolveIndependentWagers } from './independent';
import { resolveNumberedWagers } from './numbered';
import { resolveSpecialtyWagers } from './specialty';
import { resolveBonus } from './bonus';
import { finalizeRoll } from './winningReturn';

/** Resolve the whole table against the pre-roll phase, posting only after
 * every family has contributed its exact ledger entries. */
export function settleTable(state: GameState, dice: DicePair) {
  const total = diceTotal(dice);
  const contracts = resolveContracts(state, total);
  const independent = resolveIndependentWagers(contracts.wagers, total);
  const numbered = resolveNumberedWagers(state, independent.wagers, total, contracts.arrival);
  const specialty = resolveSpecialtyWagers(state, numbered.wagers, dice);
  const bonus = resolveBonus(state.bonus, specialty.wagers, total);

  const settlement = finalizeRoll([
    ...contracts.entries,
    ...independent.entries,
    ...numbered.entries,
    ...specialty.entries,
    ...bonus.entries,
  ]);

  return {
    settlement,
    wagers: bonus.wagers,
    bonus: bonus.bonus,
    lineNet: contracts.net,
    independentNet: normalizeTokens(independent.net + numbered.net + specialty.net),
    bonusNet: bonus.net,
  };
}
