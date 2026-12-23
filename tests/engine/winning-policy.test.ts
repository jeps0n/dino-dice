import { describe, expect, it } from 'vitest';
import { createSettlement } from '../../src/game/settlement/ledger';
import { winningStakePolicy, wagerFamily } from '../../src/game/settlement/winningPolicy';
import { winningReturn } from '../../src/game/settlement/winningReturn';
import { BET_IDS, wagerTotal } from '../../src/game/bets';
import { initialState, transition } from '../../src/game/state';

describe('Configurable winning stake and messaging', () => {
  it.each(BET_IDS)('supports both policies for %s with identical net profit', id => {
    const family = wagerFamily(id);
    const keep = createSettlement({ [id]: 3 }, { ...winningStakePolicy, [family]: 'keep' });
    const give = createSettlement({ [id]: 3 }, { ...winningStakePolicy, [family]: 'give' });
    for (const ledger of [keep, give]) ledger.settle(id, 'win', 4.5);
    expect(keep.result()).toMatchObject({ wagers: { [id]: 3 }, returned: 4.5, net: 4.5 });
    expect(give.result()).toMatchObject({ wagers: {}, returned: 7.5, net: 4.5 });
    expect(winningReturn(keep.result().entries, [family])).toBe(4.5);
    expect(winningReturn(give.result().entries, [family])).toBe(7.5);
  });

  it('aggregates all wins without losses or pushes; permits explicit family filters', () => {
    const ledger = createSettlement({ pass: 3, field: 1, 'big-6': 2, 'big-8': 5, 'dont-pass-odds': 1, 'bonus-small': 1 });
    ledger.settle('pass', 'win', 3);
    ledger.settle('field', 'win', 1);
    ledger.settle('big-6', 'win', 2);
    ledger.settle('big-8', 'lose', 0);
    ledger.settle('dont-pass-odds', 'push', 0);
    ledger.settle('bonus-small', 'win', 30);
    expect(winningReturn(ledger.result().entries)).toBe(38);
    expect(winningReturn(ledger.result().entries, ['bonus'])).toBe(31);
    expect(ledger.result().returned).toBe(39);
  });

  it('stores distinct completed roll events even when consecutive wins are identical', () => {
    const state = { ...initialState(), pocket: 0, credits: 97, wagers: { pass: 3 } };
    const first = transition(state, { type: 'roll', dice: [5, 6] }).state;
    const second = transition(first, { type: 'roll', dice: [5, 6] }).state;
    expect(first).toMatchObject({ lastWin: 3, rollSequence: 1 });
    expect(second).toMatchObject({ lastWin: 3, rollSequence: 2 });
    expect(second.credits + wagerTotal(second.wagers)).toBe(106);
    expect(transition(second, { type: 'clear' }).state.lastWin).toBe(3);
  });

});
