import { BONUS_IDS, type BonusBetId, type Wagers } from '../bets';
import { HOUSE_RULES } from '../gameConfig';
import { createSettlement } from './ledger';

export const BONUS_GROUPS = [
  { id: 'bonus-small', name: 'SMALL', key: 'small', numbers: [2, 3, 4, 5, 6] },
  { id: 'bonus-all', name: 'ALL', key: 'all', numbers: [2, 3, 4, 5, 6, 8, 9, 10, 11, 12] },
  { id: 'bonus-tall', name: 'TALL', key: 'tall', numbers: [8, 9, 10, 11, 12] },
] as const;
export interface BonusState {
  open: boolean;
  seen: number[];
}

export const initialBonus = (): BonusState => ({ open: true, seen: [] });
export const bonusPayout = (id: BonusBetId) =>
  HOUSE_RULES.allTallSmall[BONUS_GROUPS.find(group => group.id === id)!.key];

export function resolveBonus(bonus: BonusState, wagers: Wagers, total: number) {
  const ledger = createSettlement(wagers);
  if (total === 7) {
    for (const id of BONUS_IDS) ledger.settle(id, 'lose', 0);
    return { bonus: initialBonus(), ...ledger.result() };
  }

  const seen = [...new Set([...bonus.seen, total])];
  for (const group of BONUS_GROUPS) {
    const stake = wagers[group.id] ?? 0;
    const alreadyCompleted = group.numbers.every(n => bonus.seen.includes(n));
    if (stake && !alreadyCompleted && group.numbers.every(n => seen.includes(n))) {
      ledger.settle(group.id, 'win', stake * bonusPayout(group.id));
    }
  }

  return { bonus: { open: false, seen }, ...ledger.result() };
}
