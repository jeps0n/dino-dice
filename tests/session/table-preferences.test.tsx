import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { initialState, resetTablePreferences, transition, type GameState } from '../../src/game/state';
import { displayedWorking, workingStatus } from '../../src/game/workingState';
import { isAttractState } from '../../src/game/rollMetrics';
import { placementError, validateRoll } from '../../src/game/rules';
import { canResetPoint } from '../../src/game/pointReset';
import { newOddsOffers } from '../../src/game/oddsOffers';
import { PreferenceToggle } from '../../src/components/machine/PreferenceToggle';
import { ControlDeck } from '../../src/components/machine/ControlDeck';
import { BettingSurface } from '../../src/components/table/BettingSurface';

describe('Table session preferences', () => {
  it.each([null, 8] as const)('restores automatic working defaults at point %s without altering other state', point => {
    const state: GameState = { ...initialState(), point, chip: 25,
      workingOverride: point === null, hardWorkingOverride: point === null,
      layWorkingOverride: point === null, oddsWorkingOverride: point === null };
    const reset = resetTablePreferences(state);
    expect(reset).toEqual({ ...state, chip: 1, workingOverride: null, hardWorkingOverride: null,
      layWorkingOverride: null, oddsWorkingOverride: null });
    expect(displayedWorking(reset)).toBe(point !== null);
    expect(workingStatus(reset, 'lay-4')).toBe(true);
    expect(workingStatus(reset, 'hard-6')).toBe(point !== null);
  });

  it('preserves the lost Field roll and its live point through closure and reinsertion', () => {
    const funded = transition(initialState(), { type: 'insert-staged', amounts: [5] }).state;
    const placed = { ...funded, chip: 5 };
    const after = transition(transition(placed, { type: 'place', id: 'field' }).state,
      { type: 'roll', dice: [4, 4] }).state;
    expect(isAttractState(after)).toBe(true);
    expect(after.point).toBe(8);
    const reset = resetTablePreferences(after);
    expect(reset).toEqual({ ...after, chip: 1 });
    expect(reset.history).toBe(after.history);
    expect(reset.dice).toBe(after.dice);
    expect(reset.lastSettlement).toBe(after.lastSettlement);
    const resumed = transition(reset, { type: 'insert-staged', amounts: [5] }).state;
    expect(resumed.point).toBe(8);
    expect(canResetPoint(resumed)).toBe(true);
    expect(placementError(resumed, 'pass')).not.toBeNull();
    const allField = transition({ ...resumed, chip: 5 }, { type: 'place', id: 'field' }).state;
    expect(validateRoll(allField).valid).toBe(true);
    expect(isAttractState(allField)).toBe(false);
  });

  it.each(['pass', 'dont-pass', 'come', 'dont-come'] as const)('suppresses only the %s convenience offer', id => {
    const before: GameState = { ...initialState(), credits: 100,
      point: id === 'come' || id === 'dont-come' ? 8 : null, wagers: { [id]: 3 } };
    const after = transition(before, { type: 'roll', dice: [4, 5] }).state;
    const offers = newOddsOffers(before, after);
    expect(offers).toHaveLength(1);
    expect(newOddsOffers(before, after, false)).toEqual([]);
    expect(newOddsOffers(before, after, true)).toEqual(offers);
    expect(placementError(after, offers[0].id)).toBeNull();
    expect(transition(after, { type: 'place-odds', id: offers[0].id, amount: 3 }).state.wagers[offers[0].id]).toBe(3);
  });

  it.each([true, false])('reports both preference states accessibly: %s', enabled => {
    for (const [kind, label] of [['wager-limit', 'Wager Limits'], ['odds-suggestions', 'Odds Suggestions']] as const) {
      const markup = renderToStaticMarkup(<PreferenceToggle kind={kind} enabled={enabled} onToggle={() => {}} />);
      expect(markup).toContain(`aria-pressed="${enabled}"`);
      expect(markup).toContain('aria-describedby=');
      expect(markup).toContain(`>${label}: ${enabled ? 'ON' : 'OFF'}</span>`);
    }
  });

  it('uses one Bets Are explanation regardless of phase or override', () => {
    for (const point of [null, 6] as const) {
      for (const workingOverride of [null, true, false]) {
        const markup = renderToStaticMarkup(<ControlDeck state={{ ...initialState(), point, workingOverride }}
          rolling={false} onRoll={() => {}} dispatch={() => {}} />);
        expect(markup).toContain('>Applies to Place, Buy, Lay, Hardways, and Odds bets.</span>');
      }
    }
  });

  it('renders the requested specialty view without changing game state', () => {
    const props = { state: initialState(), rolling: false, onPlace: () => {}, onResetPoint: () => {} };
    const classic = renderToStaticMarkup(<BettingSurface {...props} />);
    const hop = renderToStaticMarkup(<BettingSurface {...props} specialtyTab="hop" />);
    expect(classic).toContain('aria-labelledby="specialty-tab-classic"');
    expect(hop).toContain('aria-labelledby="specialty-tab-hop"');
  });
});
