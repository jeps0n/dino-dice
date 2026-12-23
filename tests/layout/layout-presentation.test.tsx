import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { initialState } from '../../src/game/state';
import { BET_IDS } from '../../src/game/bets';
import { BettingSurface } from '../../src/components/table/BettingSurface';
import { DemBonezBonus } from '../../src/components/upperDeck/DemBonezBonus';
import { ControlDeck } from '../../src/components/machine/ControlDeck';
describe('Stable presentation contracts', () => {
  it('renders one independent token overlay per occupied wager, including bonus', () => {
    const state = {
      ...initialState(),
      wagers: Object.fromEntries(BET_IDS.map(id => [id, 1])),
    };
    const props = { state, onPlace: () => {} };
    const markup = renderToStaticMarkup(
      <>
        <BettingSurface {...props} rolling={false} onResetPoint={() => {}} />
        <DemBonezBonus {...props} />
      </>,
    );
    expect(markup.match(/class="wager-token /g)).toHaveLength(BET_IDS.filter(id => !id.startsWith('hop-')).length);
    expect(markup.match(/<\/span><\/span><span class="wager-token /g)).toHaveLength(BET_IDS.filter(id => !id.startsWith('hop-')).length);
  });

  it('renders the working status and total wager with the same label class', () => {
    const markup = renderToStaticMarkup(
      <ControlDeck
        state={initialState()}
        dispatch={() => {}}
        onRoll={() => {}}
        rolling={false}
      />,
    );
    expect(markup).toContain('class="working-readout control-label"');
    expect(markup).toContain('Bets Are:');
    expect(markup).toContain('class="control-label">Total Wager');
  });
});
