import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ControlDeck } from '../../src/components/machine/ControlDeck';
import { initialState, transition, type GameState } from '../../src/game/state';
import { validateRoll } from '../../src/game/rules';
import { workingStatus } from '../../src/game/workingState';
import { createNextRoll } from '../../src/dev/nextRoll';
import { wagerTotal, type Wagers } from '../../src/game/bets';

function funded(wagers: Wagers = {}): GameState {
  return {
    ...initialState(),
    pocket: 0,
    credits: 100 - wagerTotal(wagers),
    wagers,
  };
}

describe('Minimum three working tokens', () => {
  it.each([
    [{ pass: 1, 'place-4': 2 }, 3, 1, false],
    [{ pass: 2, 'buy-5': 5 }, 7, 2, false],
    [{ 'place-4': 3 }, 3, 0, false],
    [{ field: 3, 'buy-5': 5 }, 8, 3, true],
    [{ 'hard-4': 3 }, 3, 0, false],
    [{ 'bonus-tall': 3 }, 3, 3, true],
    [{ 'any-seven': 3 }, 3, 3, true],
    [{}, 0, 0, false],
  ] as const)('counts working stakes in %j', (wagers, committedTotal, workingTotal, valid) => {
    const state = funded(wagers);
    expect(validateRoll(state)).toMatchObject({ committedTotal, workingTotal, valid });
    if (!valid) {
      expect(transition(state, { type: 'roll', dice: [3, 3] }).state).toBe(state);
    }
  });

  it('recalculates on manual toggle without changing the total or accounting', () => {
    const off = funded({ pass: 1, 'place-4': 2 });
    const on = transition(off, { type: 'toggleWorking' }).state;
    expect(validateRoll(on)).toMatchObject({ committedTotal: 3, workingTotal: 3, valid: true });
    expect(on.wagers).toEqual(off.wagers);
    expect(on.credits).toBe(off.credits);
    expect(validateRoll(transition(on, { type: 'toggleWorking' }).state).valid).toBe(false);
  });

  it('recalculates after phase transition and seven-out', () => {
    const state = funded({ 'lay-10': 3, 'place-4': 3 });
    const on = transition(state, { type: 'roll', dice: [3, 3] }).state;
    expect(validateRoll(on).workingTotal).toBe(6);
    const out = transition(on, { type: 'roll', dice: [3, 4] }).state;
    expect(validateRoll(out).workingTotal).toBe(0);
    expect(out.wagers).toEqual({});
  });

  it('counts traveling dark odds by default and excludes traveling light odds on come-out', () => {
    const state = funded({ 'come-6': 1, 'come-6-odds': 2, 'dont-come-9': 1, 'dont-come-9-odds': 1 });
    expect(validateRoll(state)).toMatchObject({ committedTotal: 5, workingTotal: 3, valid: true });
    const manual = transition(state, { type: 'toggleWorking' }).state;
    expect(validateRoll(manual).workingTotal).toBe(5);
  });

  it('counts automatically working Lay on come-out', () => {
    const state = funded({ 'lay-4': 3 });
    expect(workingStatus(state, 'lay-4')).toBe(true);
    expect(validateRoll(state).workingTotal).toBe(3);
  });

  it('can fall below minimum by clearing a working denomination', () => {
    const state = { ...funded({ field: 3, 'buy-4': 5 }), lastBet: { id: 'field' as const, amount: 1 } };
    const next = transition(state, { type: 'clear' }).state;
    expect(validateRoll(next)).toMatchObject({ committedTotal: 7, workingTotal: 2, valid: false });
  });

  it('does not allow a developer pair to bypass the engine guard', () => {
    const slot = createNextRoll();
    slot.arm([6, 5]);
    const state = funded({ pass: 1, 'place-4': 2 });
    expect(transition(state, { type: 'roll', dice: [6, 5] }).state).toBe(state);
    expect(slot.getSnapshot()).toEqual([6, 5]);
  });

  it('renders the working total and disables Roll when insufficient working stakes exist', () => {
    const state = funded({ pass: 1, 'place-4': 2 });
    const markup = renderToStaticMarkup(
      <ControlDeck state={state} dispatch={() => {}} onRoll={() => {}} rolling={false} />
    );
    expect(markup).toContain('1.00');
    expect(markup).not.toContain('3.00');
    expect(markup).not.toContain('<small');
    expect(markup).toContain('Rolling requires at least 3 tokens in working bets.');
    expect(markup).toMatch(/class="primary-button roll [^"]*"[^>]*aria-disabled="true"/);
  });
});
