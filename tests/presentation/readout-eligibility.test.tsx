import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TokenMeter } from '../../src/components/machine/TokenMeter';
import { WinDisplay } from '../../src/components/machine/WinDisplay';
import { BetZone } from '../../src/components/table/BetZone';
import { Dice } from '../../src/components/upperDeck/Dice';
import { initialState } from '../../src/game/state';
import type { BetId } from '../../src/game/bets';

describe('Shared numeric readouts', () => {
  it.each([0, 999999.99, 123456789.12])('formats %s with two decimals', amount => {
    const meter = renderToStaticMarkup(<TokenMeter label="Game Tokens" amount={amount} />);
    expect(meter).toContain(amount.toFixed(2));
    expect(meter).toContain('readout-ink');
    if (amount > 0) {
      const win = renderToStaticMarkup(<WinDisplay rolling={false} sequence={1} amount={amount} />);
      expect(win).toContain(`Win ${amount.toFixed(2)}`);
      expect(win).toContain('readout-ink');
    }
  });
  it('shows only a subdued corner number and the phase announcement', () => {
    const markup = renderToStaticMarkup(<Dice dice={[1, 2]} announcement="CRAPS" rolling={false} />);
    expect(markup).toContain('data-outcome="craps"');
    expect(markup).toContain('<strong>3</strong>');
    expect(markup).not.toContain('>Roll total<');
  });
});

describe('Unified structural eligibility presentation', () => {
  const render = (id: BetId, wagers = {}, point: 6 | null = 6, locked = false) => renderToStaticMarkup(
    <BetZone id={id} state={{ ...initialState(), wagers, point }} onPlace={() => {}} locked={locked}>WAGER</BetZone>
  );

  it.each(['come-9', 'dont-come-9', 'come-9-odds', 'dont-come-9-odds', 'dont-pass-odds', 'pass-odds'] as const)(
    'subdues empty structurally ineligible %s', id => {
      expect(render(id)).toContain('data-label-muted="true"');
    }
  );
  it.each(['come-9', 'dont-come-9', 'pass', 'dont-pass'] as const)(
    'preserves occupied contract %s at normal opacity', id => {
      expect(render(id, { [id]: 1 }, 6, true)).toContain('data-label-muted="false"');
    }
  );
  it.each([['come-9-odds', 'come-9'], ['dont-come-9-odds', 'dont-come-9'], ['pass-odds', 'pass'], ['dont-pass-odds', 'dont-pass']] as const)(
    'restores %s with its parent even when the balance is insufficient', (id, parent) => {
      const markup = render(id, { [parent]: 1 });
      expect(markup).toContain('data-label-muted="false"');
      expect(markup).toContain('data-can-place="false"');
    }
  );
  it('subdues an opposing wager but not an occupied one', () => {
    expect(render('lay-6', { 'place-6': 1 })).toContain('data-label-muted="true"');
    expect(render('place-6', { 'place-6': 1 })).toContain('data-label-muted="false"');
  });
});
