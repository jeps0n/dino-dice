import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BET_IDS } from '../../src/game/bets';
import { POINTS } from '../../src/game/gameConfig';
import { initialState } from '../../src/game/state';
import { WagerLimits } from '../../src/components/table/WagerLimits';
import badges from '../fixtures/wager-badges.json';

describe('All wager limit badges', () => {
  it('covers every stable wager ID exactly once', () => {
    expect(Object.keys(badges).sort()).toEqual([...BET_IDS].sort());
  });

  it.each(BET_IDS)('renders the approved MIN/MAX/MAX WIN for %s in every phase', id => {
    for (const point of [null, ...POINTS]) {
      const expected = id === 'pass-odds' && point !== null ? badges[`come-${point}-odds`]
        : id === 'dont-pass-odds' && point !== null ? badges[`dont-come-${point}-odds`] : badges[id];
      const markup = renderToStaticMarkup(<WagerLimits state={{ ...initialState(), point }} id={id} />);
      expect([...markup.matchAll(/class="limit-(?:minimum|maximum|return)">([^<]+)</g)].map(match => match[1])).toEqual(expected);
    }
  });
});
