import { wagerTotal, occupiedBetIds, isBonusBet, isTravelBet, isOddsBet, type BetId, type Wagers } from './bets';
import { oddsParent } from './contracts';
import type { GameState } from './state';

/** Pass locks on point establishment; Don’t Pass remains removable. */
export function isLocked(id: BetId, state: GameState): boolean {
  return (state.wagers[id] ?? 0) > 0 && ((id === 'pass' && state.point !== null) || (isTravelBet(id) && id.startsWith('come-')) || (isBonusBet(id) && !state.bonus.open));
}

export function isRemovable(id: BetId, state: GameState): boolean {
  return (state.wagers[id] ?? 0) > 0 && !isLocked(id, state);
}

export function removableWagerIds(state: GameState): BetId[] {
  return occupiedBetIds(state.wagers).filter(id => isRemovable(id, state));
}

export function hasLockedWagers(state: GameState): boolean {
  return occupiedBetIds(state.wagers).some(id => isLocked(id, state));
}

export function clearableLastBet(state: GameState) {
  const last = state.lastBet;
  return last && (state.wagers[last.id] ?? 0) >= last.amount && isRemovable(last.id, state)
    ? last : null;
}

/** UI and reducer share this exact clearing sequence. */
export function clearingAction(state: GameState) {
  const last = clearableLastBet(state);
  if (last) return { kind: 'last' as const, last };
  return removableWagerIds(state).length
    ? { kind: 'all' as const }
    : { kind: 'none' as const };
}

export function removeAllUnlocked(state: GameState): { wagers: Wagers; refund: number } {
  const wagers = { ...state.wagers };
  for (const id of removableWagerIds(state)) delete wagers[id];
  return { wagers, refund: wagerTotal(state.wagers) - wagerTotal(wagers) };
}

export function clearWagers(state: GameState): { wagers: Wagers; refund: number; message: string } {
  const action = clearingAction(state);
  if (action.kind === 'last') {
    const last = action.last;
    const wagers = { ...state.wagers };
    const { id, amount } = last;
    const remaining = (wagers[id] ?? 0) - amount;
    if (remaining > 0) wagers[id] = remaining;
    else delete wagers[id];
    let refund = amount;
    // Refund orphaned odds if a removable parent is taken down completely.
    for (const candidate of Object.keys(wagers) as BetId[]) {
      if (isOddsBet(candidate) && oddsParent(candidate, state.point)?.id === id && !remaining) {
        refund += wagers[candidate] ?? 0;
        delete wagers[candidate];
      }
    }
    return { wagers, refund, message: '' };
  }
  const result = removeAllUnlocked(state);
  return { ...result, message: wagerTotal(result.wagers) > 0 ? action.kind === 'none' ? 'Locked bets remain on the table until resolved.' : 'Locked bets remain on the table.' : '' };
}
