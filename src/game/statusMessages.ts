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
  if (id.startsWith('horn-')) return `Bet on ${id.slice(5)}`;
  if (id.startsWith('hop-')) return `Hop ${id.slice(4).replace('-', '–')}`;
  return titleWords(id.replace('dont-', 'don’t-'));
}

function titleWords(text: string): string {
  return text.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

/** Natural wager names are shared by limits, settlement and accessible labels. */
export function wagerBetLabel(id: BetId): string {
  const label = wagerLabel(id);
  if (id.startsWith('horn-')) return `bet on ${id.slice(5)}`;
  if (id.startsWith('hop-')) return `Hop bet on ${id.slice(4).replace('-', '–')}`;
  const numbered = /^(place|buy|lay|come|dont-come)-(\d+)(-odds)?$/.exec(id);
  if (numbered) return `${titleWords(numbered[1].replace('dont-', 'don’t-'))}${numbered[3] ? ' Odds' : ''} bet on ${numbered[2]}`;
  return `${label} bet`;
}

export const maximumMessage = (id: BetId, amount: number) =>
  `The maximum ${wagerBetLabel(id)} is ${amount.toLocaleString('en-US')} tokens.`;

export const minimumMessage = (id: BetId, amount: number) =>
  `The minimum ${wagerBetLabel(id)} is ${amount.toLocaleString('en-US')} ${amount === 1 ? 'token' : 'tokens'}.`;

export const tableMaximumMessage = (amount: number) =>
  `The maximum table commitment is ${amount.toLocaleString('en-US')} tokens.`;

export const rollMinimumMessage = (amount: number) =>
  `Rolling requires at least ${amount} tokens in working bets.`;

export const pointPrerequisite = (subject: string) =>
  `${subject} require an established point (PUCK ON).`;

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
  const courtesy = settlement.entries.find(entry => entry.placeReturn)?.placeReturn;
  if (courtesy) {
    return {
      message: `Place bet returned as ${courtesy.kind === 'come' ? 'Come' : "Don't Come"} bet moves to ${courtesy.point}.`,
      tone: 'guidance',
    };
  }
  if (settlement.pushRefund > 0) {
    return {
      message: `${tokenPhrase(settlement.pushRefund)} returned from unresolved or pushed bets.`,
      tone: 'guidance',
    };
  }

  return { message: '' };
}
