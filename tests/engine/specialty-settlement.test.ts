import { describe, expect, it } from 'vitest';
import { HARDWAY_IDS, ONE_ROLL_IDS, wagerTotal, type Wagers } from '../../src/game/bets';
import { initialState, transition, type GameState } from '../../src/game/state';
import { resolveSpecialtyWagers, propositionProfitMultiplier } from '../../src/game/settlement/specialty';
import { tokenUnits } from '../../src/game/tokens';
import { workingStatus } from '../../src/game/workingState';
import type { DicePair, DieFace } from '../../src/game/dice';

const pairs: DicePair[] = [];
for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) pairs.push([a as DieFace, b as DieFace]);
const funded = (wagers: Wagers): GameState => ({
  ...initialState(), pocket: 0, wagers, credits: 100 - wagerTotal(wagers),
});
const stakes = Object.fromEntries([...HARDWAY_IDS, ...ONE_ROLL_IDS].map(id => [id, id === 'horn' ? 5 : 1])) as Wagers;
const expected: Record<string, Record<number, number>> = {
  'horn-2': {2:30}, 'horn-3': {3:15}, 'horn-11': {11:15}, 'horn-12': {12:30},
  'any-craps': {2:7,3:7,12:7}, 'any-seven': {7:4}, horn: {2:6.75,3:3,11:3,12:6.75},
  'c-and-e': {2:3,3:3,12:3,11:7},
};

describe('Specialty settlement across all ordered dice pairs', () => {
  it.each(pairs)('settles physical dice %i and %i independently', (a,b) => {
    const total = a+b;
    for (const point of [null, 6] as const) for (const off of [false,true]) {
      const state = {...funded(stakes), point, hardWorkingOverride: !off, workingOverride: false};
      const settlement = resolveSpecialtyWagers(state, stakes, [a,b]);
      let profit = 0, losses = 0;
      for (const id of ONE_ROLL_IDS) {
        const win = expected[id][total];
        if (win === undefined) { losses += stakes[id]!; expect(settlement.wagers[id]).toBeUndefined(); }
        else { profit += win * stakes[id]!; expect(settlement.wagers[id]).toBe(stakes[id]); }
        expect(workingStatus(state,id)).toBe(true);
      }
      for (const id of HARDWAY_IDS) {
        const target = Number(id.slice(5));
        if (off) expect(settlement.wagers[id]).toBe(1);
        else if (total === target && a === b) {
          profit += target === 4 || target === 10 ? 7 : 9;
          expect(settlement.wagers[id]).toBe(1);
        } else if (total === target || total === 7) {
          losses++; expect(settlement.wagers[id]).toBeUndefined();
        } else expect(settlement.wagers[id]).toBe(1);
      }
      expect(settlement.returned).toBe(profit);
      expect(settlement.net).toBe(profit-losses);
      const next = transition(state,{type:'roll',dice:[a,b]}).state;
      expect(next.wagers).toEqual(settlement.wagers);
      expect(next.lastRoll).toEqual({workingBet:off?12:16, winningReturn:profit});
      expect(next.lastWin).toBe(profit);
      expect(tokenUnits(next.credits+wagerTotal(next.wagers))).toBe(tokenUnits(100+next.independentNet+next.roundingNet));
    }
  });

  it('retains full composite stakes, pays only profit and allows removal', () => {
    const first = transition(funded({horn:5,'c-and-e':2}),{type:'roll',dice:[1,1]}).state;
    expect(first.credits).toBe(132.75);
    expect(first.wagers).toEqual({horn:5,'c-and-e':2});
    expect(first.lastWin).toBe(39.75);
    const second = transition(first,{type:'roll',dice:[6,6]}).state;
    expect(second.credits).toBe(172.5);
    expect(transition(second,{type:'clear'}).state.credits).toBe(179.5);
  });

  it('combines quarter profit with true odds without rounding either', () => {
    const state = {...funded({horn:5,'come-6':1,'come-6-odds':1,'lay-10':3}),point:6 as const};
    const first = transition(state,{type:'roll',dice:[1,1]}).state;
    expect(first.lastWin).toBe(33.75);
    const next = transition(first,{type:'roll',dice:[3,3]}).state;
    expect(tokenUnits(next.credits)).toBe(tokenUnits(90+33.75+3.2+1));
    expect(tokenUnits(next.credits+wagerTotal(next.wagers))).toBe(tokenUnits(100+next.independentNet+next.lineNet+next.roundingNet));
  });

  it('derives component payouts rather than rounding the stake splits', () => {
    expect(propositionProfitMultiplier('horn',2)).toBe(6.75);
    expect(propositionProfitMultiplier('c-and-e',11)).toBe(7);
    expect(propositionProfitMultiplier('horn',7)).toBeNull();
  });
});
