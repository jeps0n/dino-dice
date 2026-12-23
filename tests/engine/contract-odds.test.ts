import { describe, expect, it } from 'vitest';
import { initialState, transition, type GameState, type Action } from '../../src/game/state';
import { POINTS, type Point } from '../../src/game/gameConfig';
import { type DicePair } from '../../src/game/dice';
import { oddsProfit, resolveContracts } from '../../src/game/settlement/contracts';
import { travelBet, travelOdds, wagerTotal, type BetId, type Wagers } from '../../src/game/bets';
import { TOKEN_UNITS, tokenUnits } from '../../src/game/tokens';
import { workingStatus } from '../../src/game/workingState';
import { isLocked } from '../../src/game/wagerRemoval';
const apply = (s: GameState, ...actions: Action[]) => actions.reduce((state, action) => transition(state, action).state, s);
const funded = () => apply(initialState(), { type:'insert', amount:100 });
const place = (id: BetId): Action => ({type:'place',id});
const roll = (dice: DicePair): Action => ({type:'roll',dice});
const diceFor = (n: number): DicePair => [Math.max(1,n-6), Math.min(6,n-1)] as DicePair;
const balanced = (wagers: Wagers, point: Point | null = 6): GameState => ({...funded(), point, wagers, credits: 100-wagerTotal(wagers)});
const conserved = (s: GameState) => expect(tokenUnits(s.pocket)+tokenUnits(s.credits)+tokenUnits(wagerTotal(s.wagers))).toBe(tokenUnits(100)+tokenUnits(s.lineNet)+tokenUnits(s.bonusNet)+tokenUnits(s.independentNet)+tokenUnits(s.roundingNet));

describe('True odds', () => {
  it.each(POINTS)('pays the exact reciprocal true odds at %i', point => {
    const ways = 6-Math.abs(7-point);
    expect(tokenUnits(oddsProfit(1,point,false))).toBe(TOKEN_UNITS*6/ways);
    expect(tokenUnits(oddsProfit(1,point,true))).toBe(TOKEN_UNITS*ways/6);
    for (const side of ['pass','dont-pass'] as const) {
      const dark = side === 'dont-pass';
      const s = balanced({[side]:3,[side+'-odds']:1},point);
      const win = apply(s, roll(diceFor(dark ? 7 : point)));
      expect(win.wagers).toEqual({ [side]: 3 });
      expect(tokenUnits(win.lineNet)).toBe(tokenUnits(3)+tokenUnits(oddsProfit(1,point,dark)));
      conserved(win);
      const lose = apply(s,roll(diceFor(dark ? point : 7)));
      expect(lose.wagers).toEqual({});
      expect(lose.lineNet).toBe(-4);
      conserved(lose);
    }
  });
  it('rejects unsupported odds and direct travel placement', () => {
    const s = balanced({},6);
    for(const id of ['pass-odds','dont-pass-odds','come-6','dont-come-8','come-6-odds','dont-come-8-odds'] as const)
      expect(apply(s,place(id))).toBe(s);
  });
  it('returns OFF odds while resolving the associated flat bet', () => {
    const s = {...balanced({pass:3,'pass-odds':2},6),oddsWorkingOverride:false};
    const next = apply(s,roll([3,3]));
    expect(next.lineNet).toBe(3);
    expect(next.wagers).toEqual({ pass: 3 });
    conserved(next);
  });
});
describe('Traveling contracts', () => {
  it.each([2,3,7,11,12])('resolves entry bets on %i', n => {
    for(const kind of ['come','dont-come'] as const) {
      const s = balanced({[kind]:3});
      const next = apply(s,roll(diceFor(n)));
      const expected = kind==='come' ? ([7,11].includes(n)?3:-3) : n===12?0:[2,3].includes(n)?3:-3;
      expect(next.lineNet).toBe(expected);
      expect(next.wagers).toEqual({});
      conserved(next);
    }
  });
  it.each(POINTS)('travels independently of the table point to %i', point => {
    for(const kind of ['come','dont-come'] as const) {
      const next = apply(balanced({[kind]:3}),roll(diceFor(point)));
      const id = travelBet(kind,point);
      expect(next.wagers).toEqual({[id]:3});
      expect(isLocked(id,next)).toBe(kind==='come');
      const withOdds = apply(next,place(travelOdds(kind,point)));
      expect(withOdds.wagers[travelOdds(kind,point)]).toBe(1);
      conserved(withOdds);
      const win = apply(withOdds,roll(diceFor(kind==='come'?point:7)));
      expect(win.wagers).toEqual({});
      const working = kind==='dont-come' || next.point!==null;
      expect(tokenUnits(win.lineNet)).toBe(tokenUnits(3)+(working?tokenUnits(oddsProfit(1,point,kind==='dont-come')):0));
      conserved(win);
    }
  });
  it('settles an older bet before moving a new bet into the same number', () => {
    const s = balanced({'come-8':3,'come-8-odds':1,come:2},6);
    const next = apply(s,roll([4,4]));
    expect(next.wagers).toEqual({'come-8':2});
    expect(tokenUnits(next.lineNet)).toBe(tokenUnits(4.2));
    conserved(next);
  });
  it('preserves unrelated travel contracts when the table point is made', () => {
    const s = balanced({'come-8':3,'dont-come-9':3,'come-8-odds':1},6);
    const next = apply(s,roll([3,3]));
    expect(next.point).toBe(null);
    expect(next.wagers).toEqual(s.wagers);
    expect(workingStatus(next,'come-8-odds')).toBe(false);
    expect(workingStatus({...next, wagers:{...next.wagers,'dont-come-9-odds':1}},'dont-come-9-odds')).toBe(true);
    conserved(next);
  });
  it('allows override to supersede automatic Come odds OFF', () => {
    const s = balanced({'come-8':3,'come-8-odds':1},null);
    const next = apply(s,{type:'toggleWorking'},roll([4,4]));
    expect(tokenUnits(next.lineNet)).toBe(tokenUnits(4.2));
    conserved(next);
  });
  it('clears explicit OFF odds on re-establishing an unrelated point', () => {
    const s = {...balanced({'come-8':3,'come-8-odds':1},null),oddsWorkingOverride:false};
    const next = apply(s,roll([2,2]));
    expect(next.wagers).toEqual({'come-8':3});
    expect(next.oddsWorkingOverride).toBe(null);
    conserved(next);
  });
  it('pockets unlocked odds and DC, leaving the locked Come', () => {
    const s = balanced({'come-8':1,'come-8-odds':2,'dont-come-9':3,'dont-come-9-odds':1});
    const next = apply(s,{type:'pocket'});
    expect(next.wagers).toEqual({'come-8':1});
    expect(next.pocket).toBe(99);
    conserved(next);
    expect(apply(next,roll([4,4])).lineNet).toBe(1);
    const ready = apply(next, {type:'insert',amount:5}, place('field'), place('field'));
    expect(apply(ready,roll([4,4])).lineNet).toBe(1);
  });
  it('keeps unrelated wager families unchanged in contract resolution', () => {
    const s = balanced({field:1,'place-6':1,'hard-8':1,'big-6':1,'lay-4':1,'buy-8':1});
    expect(resolveContracts(s,7).wagers).toEqual(s.wagers);
  });
});
