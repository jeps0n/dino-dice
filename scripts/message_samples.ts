import { BET_IDS, type BetId } from '../src/game/bets';
import { HOUSE_RULES, POINTS } from '../src/game/gameConfig';
import { initialState, transition } from '../src/game/state';
import { eligibilityError, wagerConflict } from '../src/game/rules';
import { maximumWager, minimumWager } from '../src/game/wagerLimits';
import { maximumMessage, minimumMessage, tableMaximumMessage, rollMinimumMessage, tokenPhrase } from '../src/game/statusMessages';
import { SESSION_TIMING, sessionCountdown } from '../src/session/useSessionExhaustion';

/** Exercise the actual feedback producers at configured limits and phases. */
export function messageSamples() {
  const state = initialState();
  const messages: (string | null)[] = [
    'Invalid wager selection.', 'Invalid token amount.', 'Invalid token denomination.',
    'Invalid Odds selection.', 'Not enough Game Tokens.', 'Not enough Pocket Tokens.',
    'No tokens selected.', 'No Game Tokens or unlocked bets to pocket.',
    'Locked bets remain on the table.', 'Locked bets remain on the table until resolved.',
    'Point reset is available when the table is clear.', 'The roll could not be completed.',
    tableMaximumMessage(HOUSE_RULES.maximumTotal), rollMinimumMessage(HOUSE_RULES.minimumTotal),
    ...BET_IDS.flatMap(id => [null, ...POINTS].flatMap(point => {
      const phased = { ...state, point };
      return [
        eligibilityError(phased, id),
        eligibilityError({ ...phased, wagers: { [id]: 1 }, bonus: { ...phased.bonus, open: false } }, id),
        maximumMessage(id, maximumWager(phased, id)),
        minimumWager(id) > 1 ? minimumMessage(id, minimumWager(id)) : null,
      ];
    })),
    ...BET_IDS.flatMap(id => BET_IDS.map(other => wagerConflict({ [id]: 1, [other]: 1 }, id))),
    ...[1, HOUSE_RULES.maximumTotal].map(amount => `${tokenPhrase(amount)} returned from unresolved or pushed bets.`),
    ...Array.from({ length: SESSION_TIMING.warningMs / 1000 }, (_, index) => sessionCountdown((index + 1) * 1000)),
    transition(state, { type: 'place', id: 'field' as BetId }).message,
  ];
  return [...new Set(messages.filter((value): value is string => Boolean(value)))];
}
