import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { initialState, transition } from '../../src/game/state';
import { playerFeedback } from '../../src/presentation/playerFeedback';
import { PocketDialog } from '../../src/components/dialogs/PocketDialog';
import { Dice } from '../../src/components/upperDeck/Dice';
import { Propositions } from '../../src/components/table/Propositions';
import { payoutLabel, specialtyPayout } from '../../src/game/payouts';
import { rollDice } from '../../src/game/dice';
import { resolveBonus } from '../../src/game/settlement/bonus';

describe('Player guidance', () => {
  const start = initialState();
  it('does not narrate a transfer or denomination selection', () => {
    const funded = transition(start, { type: 'insert', amount: 5 });
    expect(playerFeedback(funded, false).text).toBe('');
    expect(playerFeedback(transition(funded.state, { type: 'selectChip', amount: 1 }), false).text).toBe('');
  });
  it('derives and clears minimum guidance from actual working wagers', () => {
    const funded = transition(start, { type: 'insert', amount: 5 }).state;
    const first = transition(funded, { type: 'place', id: 'pass' });
    expect(playerFeedback(first, false)).toEqual({text: 'Rolling requires at least 3 tokens in working bets.', tone: 'warning'});
    const second = transition(first.state, { type: 'place', id: 'pass' });
    const third = transition(second.state, { type: 'place', id: 'pass' });
    expect(playerFeedback(third, false).text).toBe('');
    expect(playerFeedback(transition(third.state, { type: 'clear' }), false).text).toContain('at least 3');
  });
  it('shows actionable validation and clears it on the next valid action', () => {
    const result = transition(start, { type: 'place', id: 'field' });
    expect(playerFeedback(result, false)).toEqual({text: 'Not enough Game Tokens.', tone: 'warning'});
    expect(playerFeedback(transition(start, { type: 'insert', amount: 1 }), false).text).toBe('');
  });
  it('keeps the header geometry reserved without a disabled Play Now placeholder', () => {
    const render = (credits: number) => renderToStaticMarkup(<PocketDialog state={{...start, credits}} open onInsert={() => {}} onClose={() => {}} onPocket={() => {}} />);
    expect(render(0)).toContain('pocket-header-actions');
    expect(render(0)).not.toContain('PLAY NOW');
    expect(render(1)).toContain('PLAY NOW');
  });
});

describe('Presentation-only initial dice', () => {
  it('supports each of the 36 ordered outcomes with independent equal intervals', () => {
    const pairs = new Set<string>();
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) {
      const samples = [(a + .5) / 6, (b + .5) / 6];
      pairs.add(rollDice(() => samples.shift()!).join(','));
    }
    expect(pairs.size).toBe(36);
    const state = initialState();
    const html = renderToStaticMarkup(<Dice dice={state.dice} rolling={false} announcement={null} />);
    expect(html).toMatch(/data-faces="[1-6],[1-6]"/);
    expect(html).toContain('<strong></strong>');
    expect(state.history).toHaveLength(0);
    expect(state.dice).toBeNull();
  });
});

describe('Specialty configuration', () => {
  it('resolves All at 155 to 1 with stake return and no repeat settlement', () => {
    const bonus = { open: false, seen: [2,3,4,5,6,8,9,10,11] };
    const result = resolveBonus(bonus, {'bonus-all': 2}, 12);
    expect(result.net).toBe(310);
    expect(result.returned).toBe(312);
    expect(result.wagers['bonus-all']).toBeUndefined();
    expect(resolveBonus(result.bonus, result.wagers, 12).returned).toBe(0);
  });
  it('displays approved non-even payouts and leaves unresolved payouts blank', () => {
    expect(payoutLabel(1)).toBe('');
    expect(payoutLabel(specialtyPayout('hard-6')!)).toBe('9 TO 1');
    expect(specialtyPayout('horn')).toBeUndefined();
    expect(specialtyPayout('c-and-e')).toBeUndefined();
    const html = renderToStaticMarkup(<Propositions state={initialState()} onPlace={() => {}} />);
    expect([...html.matchAll(/data-bet="([^"]+)"/g)].map(match => match[1])).toEqual([
      'hard-6','hard-10','hard-8','hard-4','any-seven','horn-2','horn-12','horn-3','horn-11','horn','c-and-e','any-craps',
    ]);
    expect(html).toContain('30 TO 1');
    expect(html).toContain('15 TO 1');
    expect(html).toContain('7 TO 1');
    expect(html).toContain('4 TO 1');
  });
});
