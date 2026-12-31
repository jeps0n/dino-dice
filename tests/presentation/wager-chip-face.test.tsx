import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { WagerChipFace } from '../../src/components/table/WagerChipFace';
import { WagerToken } from '../../src/components/table/WagerToken';

const angle = (point: string) => {
  const [x, y] = point.split(' ').map(Number);
  expect(Math.hypot(x - 50, y - 50)).toBeCloseTo(50, 10);
  return (Math.atan2(x - 50, 50 - y) * 180 / Math.PI + 360) % 360;
};

describe('Circular wager artwork', () => {
  it('preserves four cardinal pairs and four double-width brown sectors on a common radius', () => {
    const markup = renderToStaticMarkup(<WagerChipFace />);
    const marks = [...markup.matchAll(/<path d="M 50 50 L ([\d. -]+) A 50 50 0 0 1 ([\d. -]+) Z" fill="([^"]+)"/g)];
    expect(marks).toHaveLength(12);
    marks.forEach(([, from, to, fill], index) => {
      const quarter = Math.floor(index / 3);
      const kind = index % 3;
      expect(angle(from)).toBeCloseTo(([-20, 4, 29][kind] + quarter * 90 + 360) % 360, 10);
      expect((angle(to) - angle(from) + 360) % 360).toBeCloseTo([16, 16, 32][kind], 10);
      expect(fill).toBe(['var(--display-gold)', 'var(--purple-detail)', 'var(--dice-pip)'][kind]);
    });
  });

  it('encloses the sectors between a continuous gold center and a concentric display-gold perimeter', () => {
    const markup = renderToStaticMarkup(<WagerChipFace scale={0.5} />);
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('style="--token-art-scale:0.5"');
    expect(markup).toContain('<circle cx="50" cy="50" r="50" fill="var(--wager-token-gold)"');
    expect(markup).toContain('class="wager-chip-center" cx="50%" cy="50%" fill="var(--wager-token-gold)"');
    expect(markup).toContain('class="wager-chip-perimeter" cx="50%" cy="50%" r="50%" fill="var(--display-gold)"');
    expect(markup.indexOf('wager-chip-center')).toBeGreaterThan(markup.lastIndexOf('<path'));
    expect(markup.indexOf('wager-chip-perimeter')).toBeLessThan(markup.indexOf('wager-chip-marks'));
  });

  it('uses thin, evenly spaced purple profit marks and the existing light gold', () => {
    const markup = renderToStaticMarkup(<WagerChipFace profit />);
    const marks = [...markup.matchAll(/<path d="M 50 50 L ([\d. -]+) A 50 50 0 0 1 ([\d. -]+) Z" fill="([^"]+)"/g)];
    expect(marks).toHaveLength(12);
    marks.forEach(([, from, to, fill], index) => {
      expect(angle(from)).toBeCloseTo((index * 30 + 352) % 360, 10);
      expect((angle(to) - angle(from) + 360) % 360).toBeCloseTo(16, 10);
      expect(fill).toBe('var(--purple-detail)');
    });
    expect(markup).toContain('class="wager-chip-center" cx="50%" cy="50%" fill="var(--display-gold)"');
    expect(markup).toContain('profit-chip-face');
  });

  it('preserves the amount, digit sizing and status overlays on the placed token', () => {
    const markup = renderToStaticMarkup(<WagerToken amount={250} working={false} locked minimum={300} />);
    expect(markup.match(/class="wager-chip-face"/g)).toHaveLength(1);
    expect(markup).toContain('data-digits="3"');
    expect(markup).toContain('class="token-value">250</span>');
    expect(markup).toContain('class="token-badge token-off">OFF</span>');
    expect(markup).toContain('class="token-badge token-minimum">MIN 300</span>');
    expect(markup).toContain('class="token-lock"');
  });
});
