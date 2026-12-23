import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RollHistory } from '../../src/components/upperDeck/RollHistory';
import { historyOffsetFromPointer, historyThumbFraction } from '../../src/layout/historyScrubbing';
import { equalComeColumnWidth } from '../../src/layout/useEqualComeArea';

describe('History scrubbing', () => {
  it('keeps seven visible slots and scales the thumb to the stored count', () => {
    expect(historyThumbFraction(0, 7)).toBe(1);
    expect(historyThumbFraction(6, 7)).toBe(1);
    expect(historyThumbFraction(28, 7)).toBe(.25);
    expect(historyThumbFraction(100, 7)).toBe(.07);
  });

  it('clamps both boundaries and snaps to whole roll positions', () => {
    expect(historyOffsetFromPointer(-10, 100, 25, 12, 21)).toBe(0);
    expect(historyOffsetFromPointer(100, 100, 25, 12, 21)).toBe(21);
    expect(historyOffsetFromPointer(49.5, 100, 25, 12, 21)).toBe(11);
  });

  it('preserves the grab point and works on a scaled viewport', () => {
    expect(historyOffsetFromPointer(5, 100, 25, 5, 21)).toBe(0);
    expect(historyOffsetFromPointer(80, 100, 25, 5, 21)).toBe(21);
    expect(historyOffsetFromPointer(40, 50, 12.5, 2.5, 21)).toBe(21);
    expect(historyOffsetFromPointer(30, 30, 30, 0, 0)).toBe(0);
  });

  it('renders both chevrons and a keyboard-accessible slider', () => {
    const history = Array.from({ length: 28 }, () => ({ total: 8, pointBefore: null }));
    const markup = renderToStaticMarkup(<RollHistory history={history} />);
    expect(markup).toContain('aria-label="Newer rolls"');
    expect(markup).toContain('aria-label="Older rolls"');
    expect(markup).toContain('role="slider"');
    expect(markup).toContain('aria-valuemax="21"');
    expect(markup).toContain('aria-valuenow="0"');
    expect(markup).toContain('tabindex="0"');
  });

  it('disables scrubbing when the entire history is visible', () => {
    const markup = renderToStaticMarkup(<RollHistory history={[]} />);
    expect(markup).toContain('aria-valuemax="0"');
    expect(markup).toContain('aria-disabled="true"');
    expect(markup).toContain('tabindex="-1"');
  });
});

describe('Come and Don’t Come playable area', () => {
  it.each([[900, 40, 250, 10], [720, 25, 150, 10], [1250, 54, 310, 10]])(
    'matches the playable areas at width %i and height %i',
    (width, height, dcHeight, frame) => {
      const dcWidth = equalComeColumnWidth(width, height, dcHeight, frame);
      expect((dcWidth - frame) * dcHeight).toBeCloseTo(width * height, 8);
    },
  );
});
