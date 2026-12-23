import type { FinalizedRoll } from './settlement/winningReturn';
import type { SettlementEntry } from './settlement/ledger';
import type { BetId } from './bets';
import { formatTokenAmount } from './tokens';

export function tokenPhrase(amount: number): string {
  return `${formatTokenAmount(amount)} ${amount === 1 ? 'token' : 'tokens'}`;
}

export function settlementMessage(label: string, entry: SettlementEntry): string {
  switch (entry.outcome) {
    case 'win':
      return `${label} wins ${tokenPhrase(entry.profit)}.`;
    case 'push':
      return `${label} pushes; ${tokenPhrase(entry.returnedStake)} returned.`;
    case 'lose':
      return `${label} loses ${tokenPhrase(entry.lostStake)}.`;
  }
}

export function wagerLabel(id: BetId): string {
  if (id === 'pass' || id === 'pass-odds') return id === 'pass' ? 'Pass Line' : 'Pass Line Odds';
  if (id.startsWith('bonus-')) return `${titleWords(id.slice(6))} Bonus`;
  if (id === 'c-and-e') return 'C & E';
  return titleWords(id.replace('dont-', 'don’t-'));
}

function titleWords(text: string): string {
  return text.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

export function travelMessage(label: 'come' | 'dont-come', point: number): string {
  return `${wagerLabel(label)} travels to ${point}.`;
}

export function joinStatusMessages(messages: readonly string[]): string {
  return messages.filter(Boolean).join(' ');
}

export function formatWinningMessage(amount: number): string {
  return `Win ${formatTokenAmount(amount)}`;
}

/** Only outcomes that need explanation beyond the live win and token meters. */
export function rollPlayerMessage(settlement: FinalizedRoll): { message: string; tone?: 'win' | 'guidance' } {
  if (settlement.pushRefund > 0) {
    return {
      message: `${tokenPhrase(settlement.pushRefund)} returned on unresolved or pushed bets.`,
      tone: 'guidance',
    };
  }

  return { message: '' };
}
