import { BET_IDS, isTravelBet, isBonusBet, numberBet, wagerTotal, occupiedBetIds, type BetId, type Wagers } from './bets';
import { HOUSE_RULES as RULES, POINTS } from './gameConfig';
import { contractEligibility } from './contracts';
import { wagerLabel, maximumMessage, minimumMessage, tableMaximumMessage, rollMinimumMessage, pointPrerequisite } from './statusMessages';
import type { GameState } from './state';
import { isLocked } from './wagerRemoval';
import { isWorkingWager, workingWagerIds, workingWagerTotal } from './workingState';
import { maximumWager, minimumWager } from './wagerLimits';
export { minimumWager } from './wagerLimits';

/** Shared placement restrictions for opposing wager families. */
export function opposingWagerError(wagers: Wagers, attempted?: BetId): string | null {
  const has = (id: BetId) => (wagers[id] ?? 0) > 0;
  const conflict = (subject: string, other: string) => `${subject} cannot be placed together with ${other}.`;
  if (!RULES.placement.allowOpposingLines && has('pass') && has('dont-pass')) {
    return attempted === 'dont-pass'
      ? conflict('Don’t Pass bets', 'Pass Line bets')
      : conflict('Pass Line bets', 'Don’t Pass bets');
  }
  if (has('come') && has('dont-come')) {
    return attempted === 'dont-come'
      ? conflict('Don’t Come bets', 'initial Come bets')
      : conflict('Come bets', 'initial Don’t Come bets');
  }
  for (const point of POINTS) {
    const place = has(numberBet('place', point));
    const buy = has(numberBet('buy', point));
    const lay = has(numberBet('lay', point));
    if (!RULES.placement.allowOpposingNumberBets && lay && (place || buy)) {
      if (attempted === numberBet('place', point)) return conflict(`Place bets on ${point}`, 'Lay bets');
      if (attempted === numberBet('buy', point)) return conflict(`Buy bets on ${point}`, 'Lay bets');
      return conflict(`Lay bets on ${point}`, place && buy ? 'Place and Buy bets' : place ? 'Place bets' : 'Buy bets');
    }
  }
  return null;
}

export function wagerConflict(wagers: Wagers, attempted?: BetId): string | null {
  const opposing = opposingWagerError(wagers, attempted);
  if (opposing) return opposing;
  for (const point of POINTS) {
    if (!RULES.placement.allowPlaceAndBuyTogether && wagers[numberBet('place', point)] && wagers[numberBet('buy', point)]) {
      return attempted === numberBet('buy', point)
        ? `Buy bets on ${point} cannot be placed together with Place bets.`
        : `Place bets on ${point} cannot be placed together with Buy bets.`;
    }
  }
  return null;
}

export function isOpposingWager(state: GameState, id: BetId): boolean {
  return opposingWagerError({ ...state.wagers, [id]: (state.wagers[id] ?? 0) + 1 }) !== null;
}

/** Structural eligibility drives both the interface and reducer, not affordability. */
export function eligibilityError(state: GameState, id: BetId): string | null {
  if (!BET_IDS.includes(id)) return 'Invalid wager selection.';
  const amount = (bet: BetId) => state.wagers[bet] ?? 0;
  if ((id === 'pass' || id === 'dont-pass') && RULES.placement.requireComeOutForLines && state.point !== null) {
    const label = wagerLabel(id);
    return amount(id) > 0
      ? `${label} bets cannot be increased once a point is established (PUCK ON).`
      : `${label} bets are available during come-out (PUCK OFF).`;
  }
  if ((id === 'come' || id === 'dont-come') && RULES.placement.requirePointForCome && state.point === null) {
    return pointPrerequisite(`${wagerLabel(id)} bets`);
  }
  if (isBonusBet(id) && !state.bonus.open) return `${wagerLabel(id)} bet reopens after a seven.`;
  return contractEligibility(state, id) ?? wagerConflict({ ...state.wagers, [id]: amount(id) + 1 }, id);
}

/** Common amount validation for both chip placement and odds shortcuts. */
export function amountPlacementError(state: GameState, id: BetId, amount: number): string | null {
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'Invalid token amount.';
  const eligibility = eligibilityError(state, id);
  if (eligibility) return eligibility;
  const maximum = maximumWager(state, id);
  if ((state.wagers[id] ?? 0) + amount > maximum) {
    return maximumMessage(id, maximum);
  }
  if (wagerTotal(state.wagers) + amount > RULES.maximumTotal) {
    return tableMaximumMessage(RULES.maximumTotal);
  }
  return state.credits < amount ? 'Not enough Game Tokens.' : null;
}

export function placementError(state: GameState, id: BetId): string | null {
  if (!RULES.chipDenominations.some(value => value === state.chip)) return 'Invalid token denomination.';
  return amountPlacementError(state, id, state.chip);
}

export interface WagerMinimumViolation {
  id: BetId;
  amount: number;
  minimum: number;
}

/** An empty wager is not subject to a minimum; partial stakes may be built up. */
export function wagerMinimumViolation(state: GameState, id: BetId): WagerMinimumViolation | null {
  // Previously established contracts must be allowed to resolve under changed limits.
  if (!isWorkingWager(state, id) || isLocked(id, state) || isTravelBet(id)) return null;
  const amount = state.wagers[id] ?? 0;
  const minimum = minimumWager(id);
  return amount > 0 && amount < minimum ? { id, amount, minimum } : null;
}

/** The roll threshold and displayed exposure share the same working population. */
export function validateRoll(state: GameState) {
  const committedTotal = wagerTotal(state.wagers);
  const conflict = wagerConflict(state.wagers);
  const occupied = occupiedBetIds(state.wagers);
  const working = workingWagerIds(state);
  const workingTotal = workingWagerTotal(state, working);
  const lockedOnly = working.length > 0 && working.every(id => isLocked(id, state));
  const insufficientWagers = working.flatMap(id => {
    const violation = wagerMinimumViolation(state, id);
    return violation ? [violation] : [];
  });
  const first = insufficientWagers[0];
  const excessive = occupied.find(id => {
    const maximum = maximumWager(state, id);
    return !isLocked(id, state) && !isTravelBet(id) && maximum > 0 && (state.wagers[id] ?? 0) > maximum;
  });
  const message = conflict ?? (excessive ? maximumMessage(excessive, maximumWager(state, excessive)) : null) ?? (committedTotal > RULES.maximumTotal
    ? tableMaximumMessage(RULES.maximumTotal) : null) ?? (first
    ? minimumMessage(first.id, first.minimum)
    : null) ?? (
    !lockedOnly && workingTotal < RULES.minimumTotal
      ? rollMinimumMessage(RULES.minimumTotal)
      : ''
  );

  return {
    committedTotal,
    workingTotal,
    insufficientWagers,
    lockedOnly,
    valid: message === '',
    status: committedTotal === 0 && !conflict ? 'empty' : message ? 'invalid' : 'valid',
    message,
  };
}
