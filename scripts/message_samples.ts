import { BET_IDS } from '../src/game/bets';
import { HOUSE_RULES, POINTS } from '../src/game/gameConfig';
import { initialState } from '../src/game/state';
import { maximumWager, minimumWager } from '../src/game/wagerLimits';
import { tokenPhrase, wagerLabel } from '../src/game/statusMessages';
import { SESSION_TIMING, sessionCountdown } from '../src/session/useSessionExhaustion';

/** Every message form that can reach the table readout, with configured bounds. */
export function messageSamples() {
  const state = initialState();
  const messages = [
    'Remove the opposing line bet first.',
    'Remove the opposing Come bet first.',
    'Choose a valid bet.',
    'Wait for the come-out roll to add a line bet.',
    'Wait for a point before placing Come or Don’t Come.',
    'Bonus bets reopen after a seven.',
    'Choose a valid token amount.',
    'Maximum odds reached.',
    'Not enough Game Tokens.',
    'Choose a valid token.',
    'Place a Come or Don’t Come bet first.',
    'Establish a bet before adding odds.',
    'Select tokens to add.',
    'Not enough Pocket Tokens.',
    'No Game Tokens or unlocked bets to pocket.',
    'Locked bets remain on the table.',
    'Choose valid odds.',
    'Clear all wagers before resetting the point.',
    'Unable to roll. Try again.',
    'Locked bets cannot be removed until they resolve.',
    `Table maximum is ${HOUSE_RULES.maximumTotal} committed tokens.`,
    `Place at least ${HOUSE_RULES.minimumTotal} tokens in working bets to roll.`,
    ...POINTS.flatMap(point => [
      `Remove the opposing bet on ${point} first.`,
      `Place and Buy cannot be combined on ${point}.`,
    ]),
    ...BET_IDS.flatMap(id => [
      `${wagerLabel(id)} requires at least ${minimumWager(id)} tokens.`,
      ...POINTS.map(point => `${wagerLabel(id)} maximum is ${maximumWager({ ...state, point }, id)} tokens.`),
    ]),
    ...[1, HOUSE_RULES.maximumTotal].map(amount =>
      `${tokenPhrase(amount)} returned on unresolved or pushed bets.`),
    ...Array.from({ length: SESSION_TIMING.warningMs / 1000 }, (_, index) => sessionCountdown((index + 1) * 1000)),
  ];
  return [...new Set(messages)];
}
