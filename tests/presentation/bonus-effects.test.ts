import { describe, expect, it } from 'vitest';
import { bonusEffects } from '../../src/presentation/bonusEffects';
import { initialState, transition, type GameState } from '../../src/game/state';
import type { DicePair } from '../../src/game/dice';

function setup(): GameState {
  return {
    ...initialState(),
    pocket: 0,
    credits: 85,
    wagers: { horn: 5, 'bonus-small': 5, 'bonus-all': 5 },
  };
}

const roll = (state: GameState, dice: DicePair) =>
  transition(state, { type: 'roll', dice }).state;

describe('Bonus presentation events', () => {
  it('illuminates only newly collected totals', () => {
    const state = setup();
    const first = roll(state, [1, 1]);
    expect(bonusEffects(state, first)).toEqual({ collected: [2], completed: [] });
    expect(bonusEffects(first, roll(first, [1, 1]))).toEqual({ collected: [], completed: [] });
  });

  it('celebrates a paid group only once', () => {
    const state = {
      ...setup(),
      bonus: { open: false, seen: [2, 3, 4, 5] },
    };
    const won = roll(state, [3, 3]);
    expect(bonusEffects(state, won)).toEqual({ collected: [6], completed: ['bonus-small'] });
    expect(bonusEffects(won, roll(won, [3, 3]))).toEqual({ collected: [], completed: [] });
  });

  it('celebrates simultaneous paid groups together', () => {
    const state = {
      ...setup(),
      credits: 85,
      wagers: { horn: 5, 'bonus-all': 5, 'bonus-tall': 5 },
      bonus: { open: false, seen: [2, 3, 4, 5, 6, 8, 9, 10, 11] },
    };
    const won = roll(state, [6, 6]);
    expect(bonusEffects(state, won)).toEqual({
      collected: [12], completed: ['bonus-all', 'bonus-tall'],
    });
  });

  it('does not celebrate an unbet completed group', () => {
    const state = {
      ...setup(), wagers: { horn: 5 },
      bonus: { open: false, seen: [2, 3, 4, 5] },
    };
    expect(bonusEffects(state, roll(state, [3, 3])).completed).toEqual([]);
  });

  it('does not celebrate a seven reset or a non-roll change', () => {
    const state = setup();
    expect(bonusEffects(state, roll(state, [3, 4]))).toEqual({ collected: [], completed: [] });
    const toggled = transition(state, { type: 'toggleWorking' }).state;
    expect(bonusEffects(state, toggled)).toEqual({ collected: [], completed: [] });
  });
});
