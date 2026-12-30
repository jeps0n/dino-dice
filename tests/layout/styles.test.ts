import { describe, expect, it } from 'vitest';

import { readFileSync } from 'node:fs';

const readStyle = (name: string) => readFileSync(new URL(`../../src/styles/${name}.css`, import.meta.url), 'utf8');
const foundation = readStyle('foundation');
const tokens = readStyle('tokens');
const table = readStyle('table');

describe('Fixed CSS geometry', () => {
  it('uses a single diameter and boundary-clamped anchor across wager families', () => {
    expect(foundation.match(/--token-size\s*:/g)).toHaveLength(1);
    expect(tokens).not.toMatch(/--token-size\s*:/);
    expect(tokens).toContain('width: var(--token-size)');
    expect(tokens).toContain('height: var(--token-size)');
    expect(tokens).toContain('--token-center-x: clamp(var(--token-x-edge)');
    expect(tokens).toContain('left: var(--token-center-x)');
    expect(tokens).toContain('--token-center-y: clamp(var(--token-edge)');
    expect(tokens).toContain('top: var(--token-center-y)');
  });

  it('uses one real structural frame with a shared felt gutter', () => {
    expect(table).toMatch(/\.collection-frame\s*\{\s*border: var\(--structural-border\) solid var\(--structural-bronze\);/);
    expect(table).toContain('padding: var(--structural-gutter)');
    expect(table).not.toContain('outline-offset:');
    const propsRail = table.match(/\.propositions\s*\{([^}]+)\}/)?.[1];
    expect(propsRail).not.toMatch(/\b(?:border|background|padding):/);
  });
});

describe('Vertical space budget', () => {
  it('fits all five main table rows at every supported logical height', () => {
    const clamp = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));

    for (let height = 730; height <= 1013; height++) {
      const unit = height / 100;
      const token = clamp(23, unit * 2.9, 31);
      const number = clamp(16, unit * 2.35, 26);
      const puck = clamp(48, unit * 6, 64);
      const machineSpace = height - 43 - 2 * clamp(9, unit * 1.3, 13) - 2
        - 44 - clamp(122, unit * 16.5, 171) - clamp(67, unit * 8.1, 85)
        - 3 * clamp(6, unit * .9, 9);
      const usable = machineSpace - 18 - (puck * .81 - 5) - 4 * 4;
      const board = 4 * (token + 2) + clamp(24, unit * 3.8, 43) + 4 * 3 + 10;
      const field = number * 1.59 + token + 7 + 10;
      const minimum = board + field + 3 * (token + 2 + 10);
      expect(usable, `logical height ${height}`).toBeGreaterThanOrEqual(minimum);
    }
  });
});

describe('Shared visual system', () => {
  it('uses a single FIELD read axis and symmetric number tracks', () => {
    const field = readStyle('field');
    const wager = readStyle('wager');
    expect(table).toContain('--read-axis: calc(39cqw - .39 * var(--grid-gap))');
    expect(field).toContain('--title-x: 50%');
    expect(field).toContain('flex: 1 1 0');
    expect(wager).toContain('--title-x: var(--inner-read-axis)');
    expect(wager).toContain('var(--read-axis) - 12cqw');
    expect(tokens).toContain('.line-zone, .field, .wide-zone.come');
    expect(field).toContain('margin: 0 auto');
  });

  it('uses one gold identity for Pocket and completed bonus progress', () => {
    const controls = readStyle('controls');
    const bonus = readStyle('bonus');
    expect(controls).toContain('background: var(--fossil-fill)');
    expect(controls).toContain('var(--fossil-gold) 61%');
    expect(bonus).toContain('background: var(--specialty-ground)');
    expect(bonus).toContain('grid-template-columns: repeat(3, minmax(0,1fr))');
    expect(bonus).not.toContain('visibility: hidden');
    expect(bonus).toContain('.bet-zone.bonus-disc.occupied');
    expect(bonus).toContain('background: var(--fossil-fill)');
    expect(bonus).toContain('bonus-celebration');
    expect(controls).toContain('grid-template-columns: max-content 3.5ch');
  });
});

describe('Shared token rims and message display', () => {
  it('connects existing striations with a perimeter without changing disc bounds', () => {
    const controls = readStyle('controls');
    const payments = readStyle('payments');
    expect(tokens).toContain(':is(.chip, .wager-token, .payment-chip)::after');
    expect(tokens).toContain('border: 1px solid var(--token-rim)');
    expect(tokens).toContain('inset: calc(-1 * var(--token-striation-width))');
    expect(controls).toContain('--token-rim: var(--chip-edge, var(--muted-lavender))');
    expect(foundation).toContain('--muted-lavender: #77717f');
    expect(controls).toContain('outline: 3px solid var(--accent)');
    expect(payments).toContain('border: var(--token-striation-width) dashed var(--token-rim)');
  });
  it('keeps table feedback on one line', () => {
    const viewport = readStyle('viewport');
    expect(viewport.match(/\.win-display \.table-message\s*\{([^}]+)\}/)?.[1]).toContain('white-space: nowrap');
  });
});
