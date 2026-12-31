import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BettingSurface } from '../../src/components/table/BettingSurface';
import { DemBonezBonus } from '../../src/components/upperDeck/DemBonezBonus';
import { MachineHeader } from '../../src/components/machine/MachineHeader';
import { ControlDeck } from '../../src/components/machine/ControlDeck';
import { initialState } from '../../src/game/state';

const state = { ...initialState(), credits: 100, point: 6 as const };
const props = { state, onPlace: () => {}, rolling: false, onResetPoint: () => {}, onToggleLimits: () => {} };

describe('Wager limit presentation', () => {
  it('shows the opt-in readouts on all visible positions without changing wager IDs', () => {
    const hidden = renderToStaticMarkup(<BettingSurface {...props} />);
    const visible = renderToStaticMarkup(<BettingSurface {...props} showLimits />);
    const ids = (html: string) => html.match(/data-bet="[^"]+"/g);
    expect(ids(visible)).toEqual(ids(hidden));
    expect(hidden).not.toContain('class="wager-limits"');
    expect(visible).toContain('aria-pressed="true"');
    expect(visible).toContain('Minimum 1, maximum 240, maximum win 440');
    expect(visible).toContain('Minimum 4, maximum 100, maximum win 675');
    expect(visible).not.toContain('TABLE MAX');
    expect(visible).toContain('RESET POINT');
  });

  it('shows the legend and table cap in distinct regions only while limits are enabled', () => {
    const header = (showLimits: boolean) => renderToStaticMarkup(
      <MachineHeader state={state} rolling={false} onPocketAll={() => {}} showLimits={showLimits} />
    );
    const controls = (showLimits: boolean) => renderToStaticMarkup(
      <ControlDeck state={state} rolling={false} dispatch={() => {}} onRoll={() => {}} showLimits={showLimits} />
    );
    expect(header(false)).not.toContain('Wager limit key');
    expect(header(true)).toContain('MIN BET');
    expect(header(true)).toContain('MAX BET');
    expect(header(true)).toContain('MAX WIN');
    expect(controls(false)).not.toContain('TABLE MAX');
    expect(controls(true)).toContain('TABLE MAX');
    expect(controls(true)).toContain('>3000</strong>');
  });

  it('uses the same readout for the bonus positions', () => {
    const html = renderToStaticMarkup(<DemBonezBonus state={state} onPlace={() => {}} showLimits />);
    expect(html).toContain('Minimum 1, maximum 25, maximum win 3900');
    expect(html.match(/class="wager-limits"/g)).toHaveLength(3);
  });
});
