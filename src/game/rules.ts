import { BET_IDS, isOddsBet, isTravelBet, isBonusBet, numberBet, wagerTotal, occupiedBetIds, type BetId, type Wagers } from './bets';
import { HOUSE_RULES as RULES, POINTS } from './gameConfig';
import { contractEligibility } from './contracts';
import { wagerLabel } from './statusMessages';
import type { GameState } from './state';
import { isLocked } from './wagerRemoval';
import { isWorkingWager, workingWagerIds, workingWagerTotal } from './workingState';
import { maximumWager, minimumWager } from './wagerLimits';
export { minimumWager } from './wagerLimits';

/** Shared placement restrictions for opposing wager families. */
export function opposingWagerError(wagers: Wagers): string | null {
  const has = (id: BetId) => (wagers[id] ?? 0) > 0;
  if (!RULES.placement.allowOpposingLines && has('pass') && has('dont-pass')) {
    return 'Remove the opposing line bet first.';
  }
  if (has('come') && has('dont-come')) return 'Remove the opposing Come bet first.';
  for (const point of POINTS) {
    const place = has(numberBet('place', point));
    const buy = has(numberBet('buy', point));
    const lay = has(numberBet('lay', point));
    if (!RULES.placement.allowOpposingNumberBets && lay && (place || buy)) {
      return `Remove the opposing bet on ${point} first.`;
    }

  }
  return null;
}

export function wagerConflict(wagers: Wagers): string | null {
  const opposing = opposingWagerError(wagers);
  if (opposing) return opposing;
  for (const point of POINTS) {
    if (!RULES.placement.allowPlaceAndBuyTogether && wagers[numberBet('place', point)] && wagers[numberBet('buy', point)]) {
      return `Place and Buy cannot be combined on ${point}.`;
    }
  }
  return null;
}

export function isOpposingWager(state: GameState, id: BetId): boolean {
  return opposingWagerError({ ...state.wagers, [id]: (state.wagers[id] ?? 0) + 1 }) !== null;
}

/** Structural eligibility drives both the interface and reducer, not affordability. */
export function eligibilityError(state: GameState, id: BetId): string | null {
  if (!BET_IDS.includes(id)) return 'Choose a valid bet.';
  const amount = (bet: BetId) => state.wagers[bet] ?? 0;
  const conflict = wagerConflict({ ...state.wagers, [id]: amount(id) + 1 });
  if (conflict) return conflict;
  if ((id === 'pass' || id === 'dont-pass') && RULES.placement.requireComeOutForLines && state.point !== null) {
    return 'Wait for the come-out roll to add a line bet.';
  }
  if ((id === 'come' || id === 'dont-come') && RULES.placement.requirePointForCome && state.point === null) {
    return 'Wait for a point before placing Come or Don’t Come.';
  }
  if (isBonusBet(id) && !state.bonus.open) return 'Bonus bets reopen after a seven.';
  return contractEligibility(state, id);
}

/** Common amount validation for both chip placement and odds shortcuts. */
export function amountPlacementError(state: GameState, id: BetId, amount: number): string | null {
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'Choose a valid token amount.';
  const eligibility = eligibilityError(state, id);
  if (eligibility) return eligibility;
  const maximum = maximumWager(state, id);
  if ((state.wagers[id] ?? 0) + amount > maximum) {
    return isOddsBet(id) ? 'Maximum odds reached.' : `${wagerLabel(id)} maximum is ${maximum} tokens.`;
  }
  if (wagerTotal(state.wagers) + amount > RULES.maximumTotal) {
    return `Table maximum is ${RULES.maximumTotal} committed tokens.`;
  }
  return state.credits < amount ? 'Not enough Game Tokens.' : null;
}

export function placementError(state: GameState, id: BetId): string | null {
  if (!RULES.chipDenominations.some(value => value === state.chip)) return 'Choose a valid token.';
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
  const message = conflict ?? (committedTotal > RULES.maximumTotal
    ? `Table maximum is ${RULES.maximumTotal} committed tokens.` : null) ?? (excessive ? `${wagerLabel(excessive)} maximum is ${maximumWager(state, excessive)} tokens.` : null) ?? (first
    ? `${wagerLabel(first.id)} requires at least ${first.minimum} tokens.`
    : null) ?? (
    !lockedOnly && workingTotal < RULES.minimumTotal
      ? `Place at least ${RULES.minimumTotal} tokens in working bets to roll.`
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
