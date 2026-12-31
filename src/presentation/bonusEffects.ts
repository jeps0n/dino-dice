import { BONUS_GROUPS } from '../game/settlement/bonus';
import type { BonusBetId } from '../game/bets';
import type { GameState } from '../game/state';
import { isRollRecord } from '../game/history';

export interface BonusEffects {
  collected: number[];
  completed: BonusBetId[];
}

export const emptyBonusEffects = (): BonusEffects => ({
  collected: [],
  completed: [],
});

/** Derive visual events from actual settlement, not a second paytable. */
export function bonusEffects(before: GameState, after: GameState): BonusEffects {
  if (before.history === after.history || !isRollRecord(after.history[0]) || after.history[0].total === 7) {
    return emptyBonusEffects();
  }

  return {
    collected: after.bonus.seen.filter(number => !before.bonus.seen.includes(number)),
    completed: BONUS_GROUPS.filter(group =>
      (before.wagers[group.id] ?? 0) > 0 &&
      !group.numbers.every(number => before.bonus.seen.includes(number)) &&
      group.numbers.every(number => after.bonus.seen.includes(number))
    ).map(group => group.id),
  };
}
