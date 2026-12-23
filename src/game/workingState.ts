import { BET_IDS, occupiedBetIds, wagerFamily, type BetId, type Wagers } from './bets';
import { HOUSE_RULES, type NewWagerOverridePolicy } from './gameConfig';
import type { GameState } from './state';

type ControlledKind = 'place' | 'buy' | 'hard' | 'lay' | 'odds';

type WorkingOverrides = Pick<GameState, 'workingOverride' | 'hardWorkingOverride' | 'layWorkingOverride' | 'oddsWorkingOverride'>;

const AUTOMATIC: WorkingOverrides = {
  workingOverride: null,
  hardWorkingOverride: null,
  layWorkingOverride: null,
  oddsWorkingOverride: null,
};
export function controlledKind(id: BetId): ControlledKind | null {
  const family = wagerFamily(id);
  if (family === 'hardways') return 'hard';
  if (family === 'place' || family === 'buy' || family === 'lay' || family === 'odds') return family;
  return null;
}

/** Unoccupied automatic odds are neutral; all other families have explicit working status. */
export function workingStatus(state: GameState, id: BetId): boolean | null {
  const kind = controlledKind(id);
  if (kind === 'lay') return state.layWorkingOverride ?? HOUSE_RULES.working.lay[state.point === null ? 'comeOut' : 'pointOn'];
  if (kind === 'odds') {
    if (state.oddsWorkingOverride !== null) return state.oddsWorkingOverride;
    // Empty odds spots retain their neutral/unavailable status.
    if (!(state.wagers[id] ?? 0)) return null;
    if (id.startsWith('come-') || id.startsWith('dont-come-')) {
      const policy = id.startsWith('come-') ? HOUSE_RULES.working.comeOdds : HOUSE_RULES.working.dontComeOdds;
      return policy[state.point === null ? 'comeOut' : 'pointOn'];
    }
    return true;
  }
  if (kind === null) return true;
  const override = kind === 'hard' ? state.hardWorkingOverride : state.workingOverride;
  if (override !== null) return override;
  return HOUSE_RULES.working[kind][state.point === null ? 'comeOut' : 'pointOn'];
}

/** The button reflects Place/Buy by default; Hardways have their own default. */
export function displayedWorking(state: GameState): boolean {
  return state.workingOverride ?? HOUSE_RULES.working.place[state.point === null ? 'comeOut' : 'pointOn'];
}

export function toggleWorking(state: GameState) {
  const enabled = !displayedWorking(state);
  return {
    workingOverride: enabled,
    hardWorkingOverride: enabled,
    layWorkingOverride: enabled,
    oddsWorkingOverride: enabled,
  };
}

/** Interblock §3.2: a seven-out resets Place/Buy to automatic OFF;
 * previously disabled Lay bets re-enable on a seven or a newly established point.
 * Odds removal is handled by the contract settlement lifecycle.
 */
export function workingAfterRoll(state: GameState, nextPoint: GameState['point'], total: number) {
  const sevenOut = total === 7 && state.point !== null;
  const pointEstablished = state.point === null && nextPoint !== null;
  return {
    workingOverride: sevenOut ? null : state.workingOverride,
    layWorkingOverride: (pointEstablished || total === 7) && state.layWorkingOverride === false
      ? true : state.layWorkingOverride,
  };
}

/** Occupancy and working status are independent: an OFF stake still counts. */
export function hasControlledWagers(wagers: Wagers): boolean {
  return occupiedBetIds(wagers).some(id => controlledKind(id) !== null);
}

/** Expire all manual overrides together when the final controlled stake leaves.
 * Explicit pre-arming on an empty table remains supported; unrelated changes
 * and partial denomination removals must not silently cancel the selection.
 */
export function expireWorkingOverrides(previous: GameState, next: GameState, endPrearm = false): GameState {
  return (endPrearm || hasControlledWagers(previous.wagers)) && !hasControlledWagers(next.wagers)
    ? { ...next, ...AUTOMATIC } : next;
}

/** Only successful placement of a controlled wager can reset an override.
 * Always-working placements and rejected actions never reset it. */
export function workingAfterPlacement(
  id: BetId,
  policy: NewWagerOverridePolicy = HOUSE_RULES.working.newWagerOverridePolicy,
): Partial<WorkingOverrides> {
  return policy === 'reset' && controlledKind(id) !== null ? AUTOMATIC : {};
}

export function isWorkingWager(state: GameState, id: BetId): boolean {
  return (state.wagers[id] ?? 0) > 0 && workingStatus(state, id) === true;
}

export function workingWagerIds(state: GameState, ids: readonly BetId[] = BET_IDS): BetId[] {
  return occupiedBetIds(state.wagers, ids).filter(id => isWorkingWager(state, id));
}

export function workingWagerTotal(state: GameState, ids: readonly BetId[] = BET_IDS): number {
  return workingWagerIds(state, ids).reduce((total, id) => total + (state.wagers[id] ?? 0), 0);
}
