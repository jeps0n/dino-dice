import { describe, expect, it } from 'vitest';
import { initialState, transition, type Action } from '../../src/game/state';
import { createNextRoll } from '../../src/dev/nextRoll';

describe('Every load starts a new player', () => {
  it('reinitializes every game value regardless of a previous game', () => {
    const actions: Action[] = [
      { type: 'insert', amount: 100 },
      { type: 'selectChip', amount: 5 },
      { type: 'place', id: 'pass' },
      { type: 'place', id: 'bonus-small' },
      { type: 'place', id: 'place-4' },
      { type: 'toggleWorking' },
      { type: 'roll', dice: [3, 3] },
    ];
    const played = actions.reduce((state, action) => transition(state, action).state, initialState());
    expect(played.point).toBe(6);
    expect(played.history).toHaveLength(1);
    expect(played.bonus.seen).toEqual([6]);

    const fresh = initialState();
    expect(fresh).toEqual({
      pocket: 100, credits: 0, wagers: {}, lastBet: null,
      point: null, workingOverride: null, hardWorkingOverride: null,
      layWorkingOverride: null, oddsWorkingOverride: null,
      history: [], bonus: { open: true, seen: [] },
      bonusNet: 0, lineNet: 0, independentNet: 0, lastWin: 0, roundingNet: 0, lastSettlement: null, rollSequence: 0, lastRoll: { workingBet: 0, winningReturn: 0 }, chip: 1, dice: null,
    });
  });

  it('creates independent mutable containers', () => {
    const first = initialState();
    const second = initialState();
    first.wagers.field = 5;
    first.bonus.seen.push(6);
    first.history.push({ total: 6, pointBefore: null });
    expect(second.wagers).toEqual({});
    expect(second.bonus.seen).toEqual([]);
    expect(second.history).toEqual([]);
  });

  it('starts the developer slot unarmed on a fresh mount', () => {
    const previous = createNextRoll();
    previous.arm([6, 5]);
    expect(createNextRoll().getSnapshot()).toBeNull();
  });
});
