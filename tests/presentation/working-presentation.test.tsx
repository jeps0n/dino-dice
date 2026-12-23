import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { initialState, transition, type Action, type GameState } from '../../src/game/state';
import { displayedWorking, expireWorkingOverrides, hasControlledWagers, workingStatus } from '../../src/game/workingState';
import { BET_IDS, wagerTotal, type BetId } from '../../src/game/bets';
import { placementError } from '../../src/game/rules';
import { BetZone } from '../../src/components/table/BetZone';
import { BettingSurface } from '../../src/components/table/BettingSurface';

const apply = (state: GameState, ...actions: Action[]) =>
  actions.reduce((current, action) => transition(current, action).state, state);
const funded = () => apply(initialState(), { type: 'insert', amount: 100 }, { type: 'selectChip', amount: 5 });
const place = (id: BetId): Action => ({ type: 'place', id });
const clear: Action = { type: 'clear' };
const toggle: Action = { type: 'toggleWorking' };
const point = (s: GameState) => apply(s, { type: 'roll', dice: [3, 3] });
const overrides = (s: GameState) => [s.workingOverride, s.hardWorkingOverride, s.layWorkingOverride, s.oddsWorkingOverride];
const automatic = [null, null, null, null];
const conserved = (s: GameState) => expect(s.pocket + s.credits + wagerTotal(s.wagers)).toBe(100 + s.lineNet + s.bonusNet + s.independentNet + s.roundingNet);
const zoneMarkup = (s: GameState, id: BetId) => renderToStaticMarkup(<BetZone state={s} id={id} onPlace={() => {}}>WAGER</BetZone>);

describe('phase-aware override lifecycle', () => {
  it('pre-arms expires after the final come-out stake is cleared', () => {
    const prearmed = apply(funded(), toggle);
    expect(displayedWorking(prearmed)).toBe(true);
    const staked = apply(prearmed, place('buy-4'));
    const cleared = apply(staked, clear);
    expect(overrides(cleared)).toEqual(automatic);
    expect(displayedWorking(cleared)).toBe(false);
    expect(workingStatus(cleared, 'hard-4')).toBe(false);
    expect(workingStatus(cleared, 'lay-4')).toBe(true);
    conserved(cleared);
  });
  it('restores point-ON defaults after clearing an explicit OFF wager', () => {
    const staked = apply(point(apply(funded(), place('bonus-small'))), place('place-4'), toggle);
    expect(displayedWorking(staked)).toBe(false);
    const cleared = apply(staked, clear);
    expect(cleared.point).toBe(6);
    expect(overrides(cleared)).toEqual(automatic);
    expect(displayedWorking(cleared)).toBe(true);
    expect(cleared.wagers).toEqual({ 'bonus-small': 5 });
    conserved(cleared);
  });
  it('preserves the override when Clear Last leaves another denomination on the same region', () => {
    const first = apply(funded(), place('place-4'), place('place-4'), toggle);
    const partial = apply(first, clear);
    expect(partial.wagers).toEqual({ 'place-4': 5 });
    expect(displayedWorking(partial)).toBe(true);
    const all = apply(partial, clear);
    expect(overrides(all)).toEqual(automatic);
    expect(all.credits).toBe(100);
    conserved(all);
  });
  it('retains the override while another controlled family remains', () => {
    const s = apply(funded(), place('lay-6'), place('hard-4'), toggle, clear);
    expect(s.wagers).toEqual({ 'lay-6': 5 });
    expect(overrides(s)).toEqual([true, true, true, true]);
    expect(overrides(apply(s, clear))).toEqual(automatic);
  });
  it('does not expire when clearing an unrelated wager', () => {
    const s = apply(funded(), place('buy-4'), toggle, place('field'), clear);
    expect(s.wagers).toEqual({ 'buy-4': 5 });
    expect(displayedWorking(s)).toBe(true);
  });
  it('expires with Pocket All even if locked Pass remains', () => {
    const s = apply(point(apply(funded(), place('pass'), place('place-4'))), toggle, { type: 'pocket' });
    expect(s.wagers).toEqual({ pass: 5 });
    expect(s.pocket).toBe(95);
    expect(s.credits).toBe(0);
    expect(overrides(s)).toEqual(automatic);
    expect(displayedWorking(s)).toBe(true);
    conserved(s);
  });
  it('expires with Pocket All when a locked bonus survives', () => {
    const s = apply(point(apply(funded(), place('bonus-small'), place('hard-4'))), toggle, { type: 'pocket' });
    expect(s.wagers).toEqual({ 'bonus-small': 5 });
    expect(overrides(s)).toEqual(automatic);
    conserved(s);
  });
  it('keeps phase changes and seven-out behavior separate from clearing', () => {
    const s = apply(funded(), place('buy-4'), toggle);
    const on = point(s);
    expect(displayedWorking(on)).toBe(true);
    const out = apply(on, { type: 'roll', dice: [3, 4] });
    expect(displayedWorking(out)).toBe(false);
    expect(out.wagers).toEqual({});
    expect(workingStatus(out, 'hard-4')).toBe(false);
    conserved(out);
  });
  it('reactivates an explicitly OFF Lay on point or seven per retained policy', () => {
    const s = apply(funded(), place('lay-4'), toggle, toggle);
    expect(workingStatus(s, 'lay-4')).toBe(false);
    expect(point(s)).toBe(s);
    const ready = apply(s, place('field'));
    expect(workingStatus(point(ready), 'lay-4')).toBe(true);
    expect(workingStatus(apply(ready, { type: 'roll', dice: [3, 4] }), 'lay-4')).toBe(true);
  });
  it('preserves independent Hardways and Lay and empty Odds automatic defaults', () => {
    for (const s of [funded(), point(apply(funded(), place('horn')))]) {
      expect(workingStatus(s, 'hard-4')).toBe(s.point !== null);
      expect(workingStatus(s, 'lay-4')).toBe(true);
      expect(workingStatus(s, 'pass-odds')).toBeNull();
    }
  });
  it('keeps unrelated settlement from expiring an occupied controlled override', () => {
    const s = apply(funded(), place('buy-4'), place('pass'), toggle, { type: 'roll', dice: [5, 6] });
    expect(s.wagers).toEqual({ 'buy-4': 5, pass: 5 });
    expect(displayedWorking(s)).toBe(true);
    expect(s.lineNet).toBe(5);
    conserved(s);
  });
  it('settlement removal shares the same expiration rule', () => {
    const s = apply(funded(), place('buy-4'), toggle);
    const result = expireWorkingOverrides(s, { ...s, wagers: {}, credits: 100 });
    expect(overrides(result)).toEqual(automatic);
    conserved(result);
  });
  it('recognizes only controlled wager IDs, including OFF stakes', () => {
    for (const id of BET_IDS) {
      expect(hasControlledWagers({ [id]: 1 })).toBe(/^(place-|buy-|lay-|hard-)|-odds$/.test(id));
    }
  });
});

describe('shared wager presentation', () => {
  it('renders OFF only for occupied nonworking regions, without disabling placement', () => {
    const s = apply(funded(), place('buy-4'));
    const markup = zoneMarkup(s, 'buy-4');
    expect(markup).toContain('class="token-badge token-off">OFF');
    expect(markup).toContain('class="token-value">5');
    expect(markup).toContain('data-can-place="true"');
    expect(markup).not.toContain('aria-disabled="true"');
    expect(zoneMarkup(s, 'place-4')).not.toContain('class="token-off"');
    expect(zoneMarkup(apply(s, toggle), 'buy-4')).not.toContain('class="token-off"');
    expect(zoneMarkup(s, 'lay-6')).not.toContain('class="token-off"');
  });
  it('uses a neutral restriction independent of OFF and preserves structural eligibility without funds', () => {
    const empty = initialState();
    const markup = zoneMarkup(empty, 'place-4');
    expect(markup).toContain('data-can-place="false"');
    expect(markup).not.toContain('aria-disabled="true"');
    expect(placementError(empty, 'place-4')).toBe('Not enough Game Tokens.');
    const restricted = zoneMarkup(funded(), 'come');
    expect(restricted).toContain('aria-disabled="true"');
    expect(restricted).toContain('data-can-place="false"');
    expect(zoneMarkup(funded(), 'dont-pass')).not.toContain('aria-disabled="true"');
  });
  it('preserves all wager regions, field premiums, and static dice markup', () => {
    const markup = renderToStaticMarkup(<BettingSurface state={funded()} onPlace={() => {}} rolling={false} onResetPoint={() => {}}/>);
    for (const id of BET_IDS.filter(id => !id.startsWith('bonus-') && !id.startsWith('hop-'))) expect(markup).toContain('data-bet="' + id + '"');
    expect(markup.match(/class="field-entry premium"/g)).toHaveLength(2);
    expect(markup).toContain('DOUBLE');
    expect(markup).toContain('TRIPLE');
    expect(markup.match(/class="field-separator"/g)).toHaveLength(6);
    expect(markup).toContain('class="engraved-die"');
  });
});
