import { describe, expect, it } from 'vitest';
import { BET_IDS, type BetId } from '../../src/game/bets';
import { POINTS } from '../../src/game/gameConfig';
import { amountPlacementError, eligibilityError, validateRoll } from '../../src/game/rules';
import { initialState, transition, type GameState } from '../../src/game/state';
import { maximumMessage } from '../../src/game/statusMessages';
import { maximumWager } from '../../src/game/wagerLimits';

const funded = (extra: Partial<GameState> = {}): GameState => ({ ...initialState(), credits: 10_000, ...extra });

describe('Wager-specific table feedback', () => {
  it.each(BET_IDS)('covers %s in every phase without mutating rejected actions', id => {
    for (const point of [null, ...POINTS]) {
      const state = funded({ point });
      const error = eligibilityError(state, id);
      if (error) {
        const result = transition(state, { type: 'place', id });
        expect(result.state).toBe(state);
        expect(result.message).toBe(error);
      } else {
        const maximum = maximumWager(state, id);
        expect(amountPlacementError(state, id, maximum + 1)).toBe(maximumMessage(id, maximum));
        expect(transition(state, { type: 'place', id }).state.wagers[id]).toBe(1);
      }
    }
  });

  it.each([['pass', 'dont-pass', 'Pass Line'], ['dont-pass', 'pass', 'Don’t Pass']] as const)(
    'prioritizes phase over the opposing line for %s', (id, other, label) => {
      expect(eligibilityError(funded({ point: 6, wagers: { [other]: 5 } }), id))
        .toBe(`${label} bets are available during come-out (PUCK OFF).`);
      expect(eligibilityError(funded({ point: 6, wagers: { [id]: 5 } }), id))
        .toBe(`${label} bets cannot be increased once a point is established (PUCK ON).`);
      expect(eligibilityError(funded({ wagers: { [other]: 5 } }), id)).toContain(`${label} bets cannot be placed together`);
    });

  it.each([['come', 'Come'], ['dont-come', 'Don’t Come']] as const)('consolidates %s traveling feedback', (kind, label) => {
    expect(eligibilityError(funded(), kind)).toBe(`${label} bets require an established point (PUCK ON).`);
    for (const point of POINTS) {
      const id: BetId = `${kind}-${point}`;
      expect(eligibilityError(funded(), id)).toBe(`${label} bets require an established point (PUCK ON).`);
      expect(eligibilityError(funded({ point }), id)).toBe(`${label} bets travel from the ${label.toUpperCase()} area.`);
      expect(eligibilityError(funded({ wagers: { [id]: 5 } }), id)).toBe(`${label} bets cannot be increased once they travel.`);
      expect(eligibilityError(funded(), `${kind}-${point}-odds`)).toContain(`${label} Odds on ${point}`);
    }
  });

  it.each(['come', 'dont-come'] as const)('keeps existing %s contracts and odds valid on come-out', kind => {
    for (const point of POINTS) {
      const traveler = `${kind}-${point}` as const;
      const odds = `${traveler}-odds` as const;
      const state = funded({ wagers: { [traveler]: 5 } });
      expect(eligibilityError(state, traveler)).toContain('cannot be increased');
      expect(eligibilityError(state, odds)).toBeNull();
      expect(transition(state, { type: 'place', id: odds }).state.wagers[odds]).toBe(1);
      expect(amountPlacementError(funded({ credits: 0 }), traveler, 1)).toContain('PUCK ON');
    }
  });

  it.each([['bonus-small', 'Small'], ['bonus-all', 'All'], ['bonus-tall', 'Tall']] as const)(
    'uses singular feedback for %s', (id, label) => {
      const state = funded();
      expect(eligibilityError({ ...state, bonus: { ...state.bonus, open: false } }, id))
        .toBe(`${label} Bonus bet reopens after a seven.`);
    });

  it('identifies attempted opposing wagers and the individual 12 without calling it a Horn', () => {
    expect(eligibilityError(funded({ wagers: { 'lay-6': 1 } }), 'buy-6')).toBe('Buy bets on 6 cannot be placed together with Lay bets.');
    expect(eligibilityError(funded({ wagers: { 'buy-6': 1, 'place-6': 1 } }), 'lay-6')).toBe('Lay bets on 6 cannot be placed together with Place and Buy bets.');
    expect(amountPlacementError(funded(), 'horn-12', 26)).toBe('The maximum bet on 12 is 25 tokens.');
  });

  it('prioritizes individual limits and retains the working minimum', () => {
    expect(validateRoll(funded({ wagers: { field: 3001 } })).message).toBe('The maximum Field bet is 200 tokens.');
    expect(validateRoll(funded({ wagers: { field: 1 } })).message).toBe('Rolling requires at least 3 tokens in working bets.');
  });
});
