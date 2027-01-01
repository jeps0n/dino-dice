import { describe, expect, it } from 'vitest';
import { BET_IDS, isOddsBet, isTravelBet, type BetId, type Wagers, wagerTotal } from '../../src/game/bets';
import { HOUSE_RULES, POINTS, type Point } from '../../src/game/gameConfig';
import { initialState, transition, type Action, type GameState } from '../../src/game/state';
import { controlledKind, isWorkingWager, workingWagerIds, workingWagerTotal, workingStatus } from '../../src/game/workingState';
import { clearingAction, isLocked, isRemovable, removableWagerIds } from '../../src/game/wagerRemoval';
import { validateRoll } from '../../src/game/rules';
import { pocketableTotal } from '../../src/game/pocket';
import { canResetPoint } from '../../src/game/pointReset';
import { isAttractState } from '../../src/game/rollMetrics';
import { playerFeedback } from '../../src/presentation/playerFeedback';

function funded(extra: Partial<GameState> = {}): GameState {
  return { ...initialState(), pocket: 0, credits: 100, ...extra };
}

function apply(state: GameState, ...actions: Action[]) {
  return actions.reduce((current, action) => transition(current, action).state, state);
}

function accounted(state: GameState) {
  return state.pocket + state.credits + wagerTotal(state.wagers)
    - state.lineNet - state.independentNet - state.bonusNet - state.roundingNet;
}

const toggle: Action = { type: 'toggleWorking' };
const place = (id: BetId): Action => ({ type: 'place', id });
const clear: Action = { type: 'clear' };
const overrides = (state: GameState) => [
  state.workingOverride, state.hardWorkingOverride, state.layWorkingOverride, state.oddsWorkingOverride,
];

describe('Wager meaning across the complete table', () => {
  it.each(BET_IDS)('partitions occupied %s without confusing working, locked and removable', id => {
    for (const point of [null, ...POINTS]) {
      for (const manual of [null, false, true]) {
        const state = funded({
          point, credits: 0, wagers: { [id]: 1 },
          bonus: { open: false, seen: [6] },
          workingOverride: manual, hardWorkingOverride: manual,
          layWorkingOverride: manual, oddsWorkingOverride: manual,
        });
        const working = controlledKind(id) === null || (manual ?? workingStatus(state, id)) === true;
        expect(isWorkingWager(state, id)).toBe(working);
        expect(workingWagerIds(state)).toEqual(working ? [id] : []);
        expect(workingWagerTotal(state)).toBe(working ? 1 : 0);
        expect(validateRoll(state).committedTotal).toBe(1);
        expect(validateRoll(state).workingTotal).toBe(working ? 1 : 0);
        expect(isRemovable(id, state)).toBe(!isLocked(id, state));
        expect(removableWagerIds(state)).toEqual(isLocked(id, state) ? [] : [id]);
        expect(pocketableTotal(state)).toBe(isLocked(id, state) ? 0 : 1);
        expect(canResetPoint(state)).toBe(false);
        expect(isAttractState(state)).toBe(false);
      }
    }
  });

  it.each(BET_IDS)('an empty %s never counts as active or removable', id => {
    const state = funded();
    expect(isWorkingWager(state, id)).toBe(false);
    expect(isRemovable(id, state)).toBe(false);
  });
});

describe('Working-only roll exception', () => {
  const lockedFixtures: { point: Point | null; wagers: Wagers; bonus?: GameState['bonus'] }[] = [
    { point: 5, wagers: { pass: 1 } },
    { point: null, wagers: { 'come-9': 1 } },
    { point: 6, wagers: { 'bonus-small': 1 }, bonus: { open: false, seen: [6] } },
  ];

  it.each(lockedFixtures)('allows a locked working stake with other OFF wagers: %j', fixture => {
    const state = funded({
      ...fixture, wagers: { ...fixture.wagers, 'buy-6': 1, 'buy-8': 1, 'hard-4': 1, 'hard-10': 1 },
      workingOverride: false, hardWorkingOverride: false,
    });
    expect(validateRoll(state)).toMatchObject({ committedTotal: 5, workingTotal: 1, valid: true, lockedOnly: true });
    expect(playerFeedback({ state, message: '' }, false).text).toBe('');
    const next = transition(state, { type: 'roll', dice: [3, 4] }).state;
    expect(next.rollSequence).toBe(1);
    expect(next.lastRoll.workingBet).toBe(1);
    for (const id of ['buy-6', 'buy-8', 'hard-4', 'hard-10'] as const) expect(next.wagers[id]).toBe(1);
    expect(accounted(next)).toBeCloseTo(accounted(state), 8);
  });

  it('enables rolling when clearing Pass leaves only a locked working Come', () => {
    const state = funded({
      wagers: { pass: 1, 'come-9': 1, 'come-9-odds': 3 },
      lastBet: { id: 'pass', amount: 1 },
    });
    expect(validateRoll(state)).toMatchObject({ committedTotal: 5, workingTotal: 2, valid: false });
    const next = apply(state, clear);
    expect(next.wagers).toEqual({ 'come-9': 1, 'come-9-odds': 3 });
    expect(validateRoll(next)).toMatchObject({ committedTotal: 4, workingTotal: 1, valid: true });
    expect(clearingAction(next).kind).toBe('all');
    expect(apply(next, clear).wagers).toEqual({ 'come-9': 1 });
  });

  it('never permits zero working stakes or a partial HORN', () => {
    const off = funded({ wagers: { 'buy-4': 3, 'hard-6': 1 } });
    expect(validateRoll(off)).toMatchObject({ workingTotal: 0, lockedOnly: false, valid: false });
    expect(transition(off, { type: 'roll', dice: [3, 3] }).state).toBe(off);
    const partial = funded({ point: 6, wagers: { pass: 1, horn: 2, 'buy-4': 3 }, workingOverride: false });
    expect(validateRoll(partial).message).toContain('The minimum Horn bet is 4');
    expect(validateRoll(partial).valid).toBe(false);
  });

  it('does not let informational guidance hide a current invalid roll', () => {
    const state = funded({ wagers: { pass: 1 } });
    const feedback = playerFeedback({ state, message: 'A push was refunded.', tone: 'guidance' }, false);
    expect(feedback).toEqual({ text: validateRoll(state).message, tone: 'warning' });
  });
});

describe('Placement override and clearing lifecycle', () => {
  for (const point of [null, 5] as const) {
    for (const policy of ['inherit', 'reset'] as const) {
      for (const enabled of [true, false]) {
        it(`${policy}, ${point ?? 'come-out'}, explicit ${enabled ? 'ON' : 'OFF'}`, () => {
          const prior = HOUSE_RULES.working.newWagerOverridePolicy;
          try {
            Object.assign(HOUSE_RULES.working, { newWagerOverridePolicy: policy });
            const state = funded({
              point, wagers: { 'buy-6': 1 },
              workingOverride: enabled, hardWorkingOverride: enabled,
              layWorkingOverride: enabled, oddsWorkingOverride: enabled,
            });
            const next = apply(state, place('buy-8'));
            expect(overrides(next)).toEqual(policy === 'inherit'
              ? [enabled, enabled, enabled, enabled] : [null, null, null, null]);
            expect(workingStatus(next, 'buy-8')).toBe(policy === 'inherit' ? enabled : point !== null);
            expect(workingStatus(next, 'buy-6')).toBe(workingStatus(next, 'buy-8'));
            expect(overrides(apply(state, place('field')))).toEqual(overrides(state));
            expect(transition({ ...state, credits: 0 }, place('buy-8')).state.workingOverride).toBe(enabled);
            expect(clearingAction(next).kind).toBe('last');
            const cleared = apply(next, { type: 'selectChip', amount: 5 }, toggle, clear);
            expect(cleared.wagers).toEqual({ 'buy-6': 1 });
            expect(clearingAction(cleared).kind).toBe('all');
            const all = apply(cleared, clear);
            expect(all.wagers).toEqual({});
            expect(all.point).toBe(point);
            expect(clearingAction(all).kind).toBe('none');
            expect(accounted(all)).toBeCloseTo(accounted(state), 8);
          } finally {
            Object.assign(HOUSE_RULES.working, { newWagerOverridePolicy: prior });
          }
        });
      }
    }
  }

  it.each(BET_IDS.filter(id => controlledKind(id) !== null && !isOddsBet(id) && !isTravelBet(id)))(
    'inherits ON/OFF for new controlled %s', id => {
      for (const point of [null, 5] as const) {
        for (const enabled of [true, false]) {
          const state = funded({
            point, workingOverride: enabled, hardWorkingOverride: enabled,
            layWorkingOverride: enabled, oddsWorkingOverride: enabled,
          });
          const result = apply(state, place(id));
          expect(result.wagers[id]).toBe(1);
          expect(isWorkingWager(result, id)).toBe(enabled);
          expect(clearingAction(result).kind).toBe('last');
          expect(apply(result, clear).wagers).toEqual({});
        }
      }
    },
  );

  it('clears latest OFF placement, all other removable positions, then protects the contract', () => {
    const state = funded({ point: 5, wagers: { pass: 1 } });
    const off = apply(state, place('place-6'), toggle, place('place-8'));
    expect(validateRoll(off)).toMatchObject({ workingTotal: 1, valid: true });
    expect(clearingAction(off).kind).toBe('last');
    const once = apply(off, clear);
    expect(once.wagers).toEqual({ pass: 1, 'place-6': 1 });
    expect(clearingAction(once).kind).toBe('all');
    const all = apply(once, clear);
    expect(all.wagers).toEqual({ pass: 1 });
    expect(clearingAction(all).kind).toBe('none');
    expect(accounted(all)).toBeCloseTo(accounted(state), 8);
    expect(clearingAction(apply(all, place('field'))).kind).toBe('last');
  });
});

describe('Message precedence during interaction', () => {
  it('explains a rejected action before a separate outstanding roll restriction', () => {
    const state = funded({ wagers: { pass: 1 }, credits: 0 });
    expect(validateRoll(state).valid).toBe(false);
    const rejected = transition(state, { type: 'place', id: 'field' });
    expect(rejected.state).toBe(state);
    expect(playerFeedback(rejected, false)).toEqual({ text: 'Not enough Game Tokens.', tone: 'warning' });
  });

  it('suppresses the same warning during a roll animation', () => {
    const state = funded({ wagers: { pass: 1 }, credits: 0 });
    const rejected = transition(state, { type: 'place', id: 'field' });
    expect(playerFeedback(rejected, true)).toEqual({ text: '', tone: 'guidance' });
    expect(playerFeedback(rejected, false).tone).toBe('warning');
  });
});
