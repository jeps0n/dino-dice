import { HOUSE_RULES } from './gameConfig';
import type { GameState } from './state';
import { removableWagerIds, removeAllUnlocked } from './wagerRemoval';

export const stagedTotal = (amounts: readonly number[]): number =>
  amounts.reduce((total, amount) => total + amount, 0);

export function validateStagedTokens(amounts: readonly number[], pocket: number): string | null {
  if (!Array.isArray(amounts) || !amounts.length ||
    amounts.some(amount => !HOUSE_RULES.insertDenominations.some(value => value === amount))) {
    return 'Select tokens to add.';
  }
  const total = stagedTotal(amounts);
  if (!Number.isSafeInteger(total) || total > pocket) return 'Not enough Pocket Tokens.';
  return null;
}

export function pocketableTotal(state: GameState): number {
  return state.credits + removableWagerIds(state).reduce((total, id) =>
    total + (state.wagers[id] ?? 0), 0);
}

export function pocketAllTokens(state: GameState) {
  const { wagers, refund } = removeAllUnlocked(state);
  return { pocket: state.pocket + state.credits + refund, credits: 0, wagers, lastBet: null };
}
