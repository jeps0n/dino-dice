import type { BetId, Wagers } from '../bets';
import { settlementMessage, wagerLabel } from '../statusMessages';
import type { ContractArrival } from './contracts';
import { normalizeTokens } from '../tokens';
import { wagerFamily, winningStakePolicy, type WagerFamily, type WinningPolicies, type WinningStakePolicy } from './winningPolicy';

export type WagerOutcome = 'win' | 'lose' | 'push' | 'pending';

export interface SettlementEntry {
  id: BetId;
  family: WagerFamily;
  outcome: Exclude<WagerOutcome, 'pending'>;
  stake: number;
  grossProfit: number;
  commission: number;
  profit: number;
  returnedStake: number;
  keptStake: number;
  lostStake: number;
  placeReturn?: ContractArrival;
}

export interface Settlement {
  wagers: Wagers;
  returned: number;
  net: number;
  messages: string[];
  entries: SettlementEntry[];
}

/** All wager handlers report through this ledger; no payout arithmetic in the UI. */
export function createSettlement(wagers: Wagers, policies: WinningPolicies = winningStakePolicy) {
  const next = { ...wagers };
  const messages: string[] = [];
  const entries: SettlementEntry[] = [];

  function settle(id: BetId, outcome: WagerOutcome, profit: number, label: string = wagerLabel(id), commission = 0,
    options: { stakePolicy?: WinningStakePolicy; placeReturn?: ContractArrival } = {}) {
    const stake = wagers[id] ?? 0;
    if (!stake || outcome === 'pending') return;
    const family = wagerFamily(id);
    const keep = outcome === 'win' && (options.stakePolicy ?? policies[family]) === 'keep';

    if (!keep) delete next[id];
    const entry: SettlementEntry = {
      id,
      family,
      outcome,
      stake,
      grossProfit: outcome === 'win' ? normalizeTokens(profit) : 0,
      commission: outcome === 'win' ? normalizeTokens(commission) : 0,
      profit: outcome === 'win' ? normalizeTokens(profit - commission) : 0,
      returnedStake: outcome === 'push' || (outcome === 'win' && !keep) ? stake : 0,
      keptStake: keep ? stake : 0,
      lostStake: outcome === 'lose' ? stake : 0,
      ...(options.placeReturn ? { placeReturn: options.placeReturn } : {}),
    };
    entries.push(entry);

    messages.push(settlementMessage(label, entry));
  }

  function result(): Settlement {
    return {
      wagers: next,
      returned: normalizeTokens(entries.reduce((sum, entry) => sum + entry.profit + entry.returnedStake, 0)),
      net: normalizeTokens(entries.reduce((sum, entry) => sum + entry.profit - entry.lostStake, 0)),
      messages,
      entries,
    };
  }

  return { wagers: next, messages, settle, result };
}

export type SettlementLedger = ReturnType<typeof createSettlement>;
