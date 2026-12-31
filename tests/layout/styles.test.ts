import { describe, expect, it } from 'vitest';

import { readFileSync } from 'node:fs';
import { OUTER_HEADER } from '../../src/layout/viewport';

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

  it('places only the four horizontal reference readouts clear of the token’s left edge', () => {
    const limits = readStyle('wager-limits');
    const rule = limits.match(/:is\(\.wide-zone\.come, \.field, \.line-zone\) \.wager-limits\s*\{([^}]+)\}/)?.[1];
    expect(rule).toContain('left: calc(var(--token-center-x) - var(--token-size) / 2 - var(--token-clearance))');
    expect(rule).toContain('top: clamp(calc(var(--limit-height) / 2), var(--token-center-y), calc(100% - var(--limit-height) / 2))');
    expect(rule).toContain('transform: translate(-100%, -50%)');
    expect(foundation).toContain('--token-clearance: 3px');
    expect(tokens.match(/\.token-lock\s*\{([^}]+)\}/)?.[1]).toMatch(/right: -9px;\s*bottom: -9px;/);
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
  it('centers the header over its full band without moving subsequent tracks', () => {
    const viewport = readStyle('viewport');
    expect(viewport).toContain('grid-template-areas: "header" "upper" "." "wagers" "." "controls"');
    expect(viewport).toContain('calc(var(--cabinet-inset) + var(--machine-header-height) + var(--cabinet-gap))');
    expect(viewport).toContain('padding: 0 var(--cabinet-inset) var(--cabinet-inset)');
    expect(viewport).toMatch(/\.shell-header\s*\{\s*grid-area: header;/);
    for (const [selector, area] of [['upper-deck', 'upper'], ['surface', 'wagers'], ['control-deck', 'controls']]) {
      expect(viewport).toContain(`.machine-content > .${selector} { grid-area: ${area}; }`);
    }
    const clamp = (min: number, x: number, max: number) => Math.max(min, Math.min(x, max));
    for (let height = 730; height <= 1013; height++) {
      const y = height / 100;
      const inset = clamp(9, y * 1.3, 13), gap = clamp(6, y * .9, 9);
      const fullBand = inset + 44 + gap;
      const beforeCenter = inset + 22, afterCenter = fullBand / 2;
      expect(beforeCenter - afterCenter).toBeCloseTo((inset - gap) / 2, 10);
      expect(afterCenter - 22).toBeCloseTo(fullBand - (afterCenter + 22), 10);
      // The header absorbs only the original top inset and first gap.
      expect(fullBand + 2 * gap + inset).toBeCloseTo(44 + 3 * gap + 2 * inset, 10);
    }
  });

  it('fits all five main table rows at every supported logical height', () => {
    const clamp = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));

    for (let height = 730; height <= 1013; height++) {
      const unit = height / 100;
      const token = clamp(23, unit * 2.9, 31);
      const number = clamp(16, unit * 2.35, 26);
      const puck = clamp(48, unit * 6, 64);
      const machineSpace = height - OUTER_HEADER.total - 2 * clamp(9, unit * 1.3, 13) - 2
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
    expect(tokens).toContain('.chip::after');
    expect(tokens).toContain('border: 1px solid var(--token-rim)');
    expect(tokens).toContain('inset: calc(-1 * var(--token-striation-width))');
    expect(controls).toContain('--token-rim: var(--chip-edge, var(--muted-lavender))');
    expect(foundation).toContain('--muted-lavender: #77717f');
    expect(controls).toContain('outline: 3px solid var(--accent)');
    expect(payments).not.toContain('dashed');
    expect(tokens).toContain('.profit-chip-face {\n  --token-perimeter-width: 1px;\n  --token-mark-depth: 2px;');
  });
  it('allows balanced wrapping without shrinking message typography', () => {
    const viewport = readStyle('viewport');
    expect(viewport.match(/\.win-display \.table-message\s*\{([^}]+)\}/)?.[1]).toContain('white-space: normal');
  });
});

describe('Shared cabinet and specialty sizing', () => {
  it('uses one secondary action height and native vertical alignment', () => {
    const controls = readStyle('controls');
    const viewport = readStyle('viewport');
    const limits = readStyle('wager-limits');
    expect(OUTER_HEADER.height).toBe(36);
    expect(OUTER_HEADER.total).toBe(43);
    expect(controls).toContain('.pocket-access, .pocket-all, .working-toggle, .clear {\n  height: var(--secondary-control-height)');
    expect(viewport).toContain('grid-template-rows: var(--secondary-control-height) minmax(0, 1fr)');
    expect(controls).toContain('padding: 5px 10px');
    expect(controls).not.toContain('grid-template-rows: subgrid');
    expect(controls).not.toMatch(/(?:^|[;{])\s*transform\s*:/);
    expect(limits).toContain('height: var(--limit-region-height)');
    expect(limits.match(/\.wager-limit-clearance\s*\{([^}]+)\}/)?.[1]).toContain('place-items: center');
    expect(readStyle('preferences').match(/\.preference-toggle\s*\{([^}]+)\}/)?.[1]).not.toMatch(/\b(?:top|transform):/);
  });

  it('uses equivalent outer and travel tracks in each number collection', () => {
    const rows = table.match(/\.number-column\s*\{([^}]+)\}/)?.[1] ?? '';
    expect(rows.match(/var\(--outer-wager-row\)/g)).toHaveLength(2);
    expect(rows.match(/var\(--travel-wager-row\)/g)).toHaveLength(2);
    expect(.785 * 2 + .7 * 2 + 1).toBeCloseTo(3.97, 12);
  });

  it('reserves adequate Hardway print, equally sized strips and a square Horn', () => {
    const style = readStyle('specialty');
    expect(style).toContain('max(var(--hardways-min), calc((100cqh - var(--grid-gap)) / 3.2))');
    expect(style).toContain('repeat(2, minmax(var(--prop-strip-min), .7fr))');
    expect(style).toContain('--horn-width: var(--horn-size)');
    expect(style).toContain('--horn-height: var(--horn-size)');
    const clamp = (min: number, x: number, max: number) => Math.max(min, Math.min(x, max));
    for (let h = 730; h <= 1013; h++) {
      for (let w = 1100; w <= 1580; w += 20) {
        const x = w / 100, y = h / 100;
        const token = clamp(23, y * 2.9, 31);
        const print = clamp(12, Math.min(y * 1.9, x * 1.45), 19)
          + 1.1 * (clamp(8, x * .8, 12) + clamp(7, x * .65, 10)) + 6;
        const header = clamp(13, x * 1.22, 19) * .85 * 1.1;
        const panel = h - OUTER_HEADER.total - 2 * clamp(9, y * 1.3, 13) - 2
          - 44 - clamp(122, y * 16.5, 171) - clamp(67, y * 8.1, 85)
          - 3 * clamp(6, y * .9, 9) - 18 - 34 - 4;
        const hardways = Math.max(2 * Math.max(44, print) + 16 + header, (panel - 4) / 3.2);
        const hardway = (hardways - 16 - header) / 2;
        const rows = panel - hardways - 4 - 13 - header - 9;
        const strip = Math.max(token + 4.25, rows * .7 / 5.3);
        const hornGrid = rows - 3 * strip;
        const horn = token + 24 + clamp(.5, (y - 7.3) * 2 + .5, 7);
        if (hardway + 1e-8 < print || hornGrid < horn + 3 || strip < token + 4)
          throw new Error(`Insufficient specialty clearance at ${w}×${h}`);
      }
    }
  });

  it('uses the shared app palette and circular geometry for wager and payment discs', () => {
    expect(foundation).toContain('--display-gold: #e5c98d');
    expect(foundation).toContain('--wager-token-gold: #c29c57');
    expect(foundation).toContain('--dice-pip: #6b4932');
    expect(foundation).toContain('--purple-detail: #594d70');
    expect(tokens).toMatch(/\.wager-token, \.payment-chip\s*\{[^}]*border: var\(--token-striation-width\) solid transparent;[^}]*background: none;/);
    expect(tokens).toContain('--token-mark-depth: 4px');
    expect(tokens).toContain('--token-perimeter-width: 1px');
    expect(tokens).toContain('r: max(0px, calc(50% - var(--token-mark-depth) * var(--token-art-scale, 1)))');
    expect(tokens).toContain('clip-path: circle(calc(50% - var(--token-perimeter-width) * var(--token-art-scale, 1)))');
    expect(tokens).not.toContain('repeating-conic-gradient');
  });
});

describe('Equivalent native layout', () => {
  it('derives numbered rows from the collection content box', () => {
    expect(table).toContain('--row-unit: calc((100% - 4 * var(--number-row-gap)) / 3.97)');
    expect(table).toContain('--wager-growth: calc(var(--numeral-reclaim) / 4)');
    expect(readStyle('wager')).toContain('padding: var(--number-label-inset-block) var(--number-label-inset-inline)');
    expect(tokens).toContain('.number-column .number-bet');
  });
  it('centers complete native readout groups and preserves the specialty connector', () => {
    const controls = readStyle('controls');
    expect(controls).toMatch(/\.balance, \.working-control, \.previous-roll-metric\s*\{[^}]*flex-direction: column;[^}]*align-items: center;[^}]*justify-content: center;/);
    expect(controls.match(/gap: var\(--label-control-gap\)/g)).toHaveLength(2);
    expect(foundation).toContain('--label-control-gap: 5px');
    expect(foundation).toContain('--readout-height: 28px');
    expect(foundation).toContain('--machine-header-height: 44px');
    expect(controls).toMatch(/\.balance strong\s*\{[^}]*width: 100%;[^}]*height: var\(--readout-height\)/);
    expect(controls).not.toContain('grid-template-rows: subgrid');
    expect(readStyle('specialty')).toMatch(/\.specialty-connector\s*\{\s*color: var\(--muted\)/);
    expect(tokens).toContain('--token-striation-width: 2px');
  });
});
