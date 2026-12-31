import { wagerTotal, type BetId, type Wagers, isOddsBet } from './bets';
import { HOUSE_RULES as RULES, type Point } from './gameConfig';
import { diceTotal, isDicePair, resolvePoint, type DicePair } from './dice';
import { placementError, amountPlacementError, validateRoll } from './rules';
import { normalizeTokens, postTokens } from './tokens';
import { completedRollMetrics, type RollMetrics } from './rollMetrics';
import { rollPlayerMessage } from './statusMessages';
import type { FinalizedRoll } from './settlement/winningReturn';
import { settleTable } from './settlement/table';
import { clearWagers } from './wagerRemoval';
import { initialBonus, type BonusState } from './settlement/bonus';
import { appendRoll, appendPointReset, type HistoryRecord } from './history';
import { pocketAllTokens, pocketableTotal, stagedTotal, validateStagedTokens } from './pocket';
import { canResetPoint } from './pointReset';
import { expireWorkingOverrides, toggleWorking, workingAfterRoll, workingAfterPlacement } from './workingState';

export interface Placement {
  id: BetId;
  amount: number;
}

export interface GameState {
  pocket: number;
  credits: number;
  wagers: Wagers;
  lastBet: Placement | null;
  point: Point | null;
  workingOverride: boolean | null;
  hardWorkingOverride: boolean | null;
  layWorkingOverride: boolean | null;
  oddsWorkingOverride: boolean | null;
  history: HistoryRecord[];
  bonus: BonusState;
  bonusNet: number;
  lineNet: number;
  independentNet: number;
  lastWin: number;
  roundingNet: number;
  lastSettlement: FinalizedRoll | null;
  rollSequence: number;
  lastRoll: RollMetrics;
  chip: number;
  dice: DicePair | null;
}

export type Action =
  | { type: 'insert'; amount: number }
  | { type: 'insert-staged'; amounts: readonly number[] }
  | { type: 'pocket' }
  | { type: 'selectChip'; amount: number }
  | { type: 'place'; id: BetId }
  | { type: 'place-odds'; id: BetId; amount: number }
  | { type: 'clear' }
  | { type: 'reset-point' }
  | { type: 'roll'; dice: DicePair }
  | { type: 'toggleWorking' };

export interface Result {
  state: GameState;
  message: string;
  tone?: 'win' | 'guidance';
}

export function initialState(): GameState {
  return {
    pocket: RULES.startingPocket,
    credits: 0,
    wagers: {},
    lastBet: null,
    point: null,
    workingOverride: null,
    hardWorkingOverride: null,
    layWorkingOverride: null,
    oddsWorkingOverride: null,
    history: [],
    bonus: initialBonus(),
    bonusNet: 0,
    lineNet: 0,
    independentNet: 0,
    lastWin: 0,
    roundingNet: 0,
    lastSettlement: null,
    rollSequence: 0,
    lastRoll: { workingBet: 0, winningReturn: 0 },
    chip: RULES.chipDenominations[0],
    dice: null,
  };
}

/** Clear table preferences without touching the completed game or point. */
export function resetTablePreferences(state: GameState): GameState {
  return { ...expireWorkingOverrides(state, state, true), chip: RULES.chipDenominations[0] };
}

export function transition(state: GameState, action: Action): Result {
  const unchanged = (message: string): Result => ({ state, message });
  const change = (next: Partial<GameState>, message: string): Result => {
    const merged = { ...state, ...next };
    merged.credits = postTokens(merged.credits);
    merged.pocket = postTokens(merged.pocket);
    merged.roundingNet = normalizeTokens(merged.roundingNet);
    merged.lineNet = normalizeTokens(merged.lineNet);
    merged.independentNet = normalizeTokens(merged.independentNet);
    return { state: expireWorkingOverrides(state, merged, action.type === 'clear' || action.type === 'pocket' || action.type === 'roll' || action.type === 'reset-point'), message };
  };

  switch (action.type) {
    case 'insert':
      if (!RULES.insertDenominations.some(value => value === action.amount)) return unchanged('Invalid token denomination.');
      if (action.amount > state.pocket) return unchanged('Not enough Pocket Tokens.');
      return change({
        pocket: state.pocket - action.amount,
        credits: state.credits + action.amount,
      }, '');
    case 'insert-staged': {
      const error = validateStagedTokens(action.amounts, state.pocket);
      if (error) return unchanged(error);
      const total = stagedTotal(action.amounts);
      return change({
        pocket: state.pocket - total,
        credits: state.credits + total,
      }, '');
    }
    case 'pocket': {
      if (!pocketableTotal(state)) return unchanged('No Game Tokens or unlocked bets to pocket.');
      const next = pocketAllTokens(state);
      const message = wagerTotal(next.wagers)
        ? 'Locked bets remain on the table.'
        : '';
      return { ...change(next, message), tone: 'guidance' };
    }
    case 'selectChip':
      if (!RULES.chipDenominations.some(value => value === action.amount)) return unchanged('Invalid token denomination.');
      return change({ chip: action.amount }, '');
    case 'place-odds':
    case 'place': {
      const amount = action.type === 'place' ? state.chip : action.amount;
      if (action.type === 'place-odds' && !isOddsBet(action.id)) return unchanged('Invalid Odds selection.');
      const error = action.type === 'place' ? placementError(state, action.id) : amountPlacementError(state, action.id, amount);
      if (error) return unchanged(error);
      return change({
        wagers: { ...state.wagers, [action.id]: (state.wagers[action.id] ?? 0) + amount },
        credits: state.credits - amount,
        lastBet: { id: action.id, amount },
        ...workingAfterPlacement(action.id),
      }, '');
    }
    case 'clear': {
      const { wagers, refund, message } = clearWagers(state);
      return { ...change({ wagers, credits: state.credits + refund, lastBet: null }, message), tone: 'guidance' };
    }
    case 'reset-point':
      if (state.point === null || !canResetPoint(state)) return unchanged('Point reset is available when the table is clear.');
      return change({ point: null, history: appendPointReset(state.history, state.point) }, '');
    case 'roll': {
      const validation = validateRoll(state);
      if (!validation.valid) return unchanged(validation.message);
      if (!isDicePair(action.dice)) return unchanged('The roll could not be completed.');
      const total = diceTotal(action.dice);
      const outcome = resolvePoint(state.point, total);
      const table = settleTable(state, action.dice);
      const { settlement } = table;
      const feedback = rollPlayerMessage(settlement);
      return { ...change({
        point: outcome.point,
        dice: action.dice,
        lastBet: null,
        lastWin: settlement.postedWin,
        lastRoll: completedRollMetrics(validation.workingTotal, settlement),
        lastSettlement: settlement,
        roundingNet: state.roundingNet + settlement.roundingAdjustment,
        rollSequence: state.rollSequence + 1,
        ...workingAfterRoll(state, outcome.point, total),
        history: appendRoll(state.history, total, state.point),
        bonus: table.bonus,
        wagers: table.wagers,
        credits: state.credits + settlement.postedReturn,
        lineNet: state.lineNet + table.lineNet,
        independentNet: state.independentNet + table.independentNet,
        bonusNet: state.bonusNet + table.bonusNet,
      }, feedback.message), tone: feedback.tone };
    }
    case 'toggleWorking':
      return change(toggleWorking(state), '');
  }
}
