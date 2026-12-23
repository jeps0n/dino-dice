import { describe, it, expect } from 'vitest';
import { initialState, transition, type Action, type GameState } from '../../src/game/state';
import { type DicePair } from '../../src/game/dice';
import { POINTS, HOUSE_RULES } from '../../src/game/gameConfig';
import { LINE_IDS, lineOutcome } from '../../src/game/settlement/lines';
import { wagerTotal } from '../../src/game/bets';
import { eligibilityError, validateRoll } from '../../src/game/rules';
import { isLocked } from '../../src/game/wagerRemoval';
import { rollTone, rollAnnouncement, nextHistoryOffset } from '../../src/game/history';

const apply = (s: GameState, ...actions: Action[]) => actions.reduce((state, action) => transition(state, action).state, s);
const funded = () => apply(initialState(), { type: 'insert', amount: 100 }, { type: 'selectChip', amount: 5 });
const line = (id: typeof LINE_IDS[number]) => apply(funded(), { type: 'place', id });
const diceFor = (total: number) => [Math.min(6, total - 1), Math.max(1, total - 6)] as DicePair;
const roll = (s: GameState, total: number) => apply(s, { type: 'roll', dice: diceFor(total) });
function conserved(s: GameState) {
  expect(s.pocket + s.credits + wagerTotal(s.wagers)).toBe(HOUSE_RULES.startingPocket + s.bonusNet + s.lineNet + s.independentNet + s.roundingNet);

}
describe('Complete flat line settlement', () => {
  it.each([2,3,7,11,12])('settles both sides on come-out %i, with exact credits and push', total => {
    const pass = roll(line('pass'), total);
    const dont = roll(line('dont-pass'), total);
    const passNet = total === 7 || total === 11 ? 5 : -5;
    const dontNet = total === 12 ? 0 : total === 2 || total === 3 ? 5 : -5;
    for (const [s, net] of [[pass, passNet], [dont, dontNet]] as const) {
      const retained = net > 0;
      expect(s).toMatchObject({ point: null, wagers: retained ? { [s === pass ? 'pass' : 'dont-pass']: 5 } : {}, credits: 100 + net - (retained ? 5 : 0), lineNet: net, lastBet: null });
      conserved(s);
    }
  });
  it.each(POINTS)('establishes %i and resolves matching point or seven for both sides', point => {
    for (const id of LINE_IDS) {
      const on = roll(line(id), point);
      expect(on).toMatchObject({ point, wagers: { [id]: 5 }, credits: 95, lineNet: 0 });
      expect(isLocked(id, on)).toBe(id === 'pass');
      expect(eligibilityError(on, id)).not.toBeNull();
      conserved(on);
      for (const total of [point, 7]) {
        const win = (total === point) === (id === 'pass');
        const s = roll(on, total);
        const retained = win;
        expect(s).toMatchObject({ point: null, wagers: retained ? { [id]: 5 } : {}, credits: win ? (retained ? 100 : 105) : 95, lineNet: win ? 5 : -5 });
        expect(rollTone(s.history[0])).toBe(total === point ? 'blue' : 'red');
        expect(rollAnnouncement(s.history[0])).toBe(total === point ? 'WINNER' : 'OUT');
        conserved(s);
      }
      for (const n of [2,3,4,5,6,8,9,10,11,12].filter(n => n !== point)) {
        const pending = roll(on,n);
        expect(pending).toMatchObject({ point, wagers: { [id]: 5 }, credits: 95, lineNet: 0 });
        expect(lineOutcome(id, point, n)).toBe('pending');
      }
    }
  });
  it('protects established Pass through clear and pocket, but releases Don’t Pass', () => {
    const on = roll(line('pass'), 6);
    expect(apply(on, { type:'clear' }).wagers).toEqual({pass:5});
    const pocketed = apply(on, { type:'pocket' });
    expect(pocketed).toMatchObject({pocket:95,credits:0,wagers:{pass:5}});
    expect(roll(pocketed,6).credits).toBe(5);
    const dark = roll(line('dont-pass'), 6);
    const cleared = apply(dark, { type:'clear' });
    expect(cleared).toMatchObject({credits:100,wagers:{},point:6});
    expect(eligibilityError(cleared,'dont-pass')).not.toBeNull();
    expect(eligibilityError(cleared,'pass')).not.toBeNull();
    expect(apply(dark,{type:'pocket'})).toMatchObject({pocket:100,credits:0,wagers:{}});
  });
  it('allows a locked-only line below minimum but requires three working tokens with removable bets', () => {
    const s = apply(funded(), {type:'selectChip',amount:1}, {type:'place',id:'pass'}, {type:'selectChip',amount:5}, {type:'place',id:'lay-10'});
    const on = apply(roll(s,4),{type:'clear'});
    expect(on.wagers).toEqual({pass:1});
    expect(validateRoll(on).valid).toBe(true);
    expect(roll(on,4).lineNet).toBe(1);
    const partial = apply(on, {type:'selectChip',amount:1}, {type:'place',id:'lay-10'});
    expect(roll(partial,4)).toBe(partial);
    const ready = apply(on, {type:'selectChip',amount:1}, {type:'place',id:'lay-10'}, {type:'place',id:'lay-10'});
    expect(roll(ready,4)).toMatchObject({credits:98,lineNet:1,wagers:{'lay-10':2,pass:1}});
  });
  it('composes line, Lay and bonus results', () => {
    const s = apply(line('dont-pass'), {type:'place',id:'lay-10'}, {type:'place',id:'bonus-all'});
    const out = roll(roll(s,6),7);
    expect(out).toMatchObject({wagers:{'dont-pass':5},lineNet:5,bonusNet:-5,credits:97.38});
    conserved(out);
    // Simultaneous line/bonus wins, with one-roll bonus final total also the point.
    const both = {
      ...line('pass'),
      point:6 as const,
      credits:90,
      wagers:{pass:5,'bonus-small':5},
      bonus:{open:false,seen:[2,3,4,5]},
    };
    const won = roll(both,6);
    expect(won).toMatchObject({wagers:{pass:5},credits:250,lineNet:5,bonusNet:150});
    conserved(won);
  });
  it('retains winning Pass as a new unlocked stake and pays only on subsequent rolls', () => {
    const won = roll(line('pass'),11);
    const again = roll(won,11);
    expect(again.lineNet).toBe(10);
    expect(again.wagers).toEqual({pass:5});
    expect(isLocked('pass',again)).toBe(false);
    const cleared = apply(again,{type:'clear'});
    expect(roll(cleared,11)).toBe(cleared);
    const supported = apply(cleared,{type:'place',id:'lay-10'});
    expect(roll(supported,11).lineNet).toBe(10);
  });
});
describe('Four-roll history navigation', () => {
  it.each([[0,20,1,4],[4,20,1,8],[8,20,1,12],[12,20,1,13],[13,20,-1,12],[1,20,-1,0],[0,4,1,0],[0,20,-1,0]] as const)('offset %i with %i rolls and direction %i is %i', (offset,count,direction,expected) => {
    expect(nextHistoryOffset(offset,count,direction)).toBe(expected);
  });
});
