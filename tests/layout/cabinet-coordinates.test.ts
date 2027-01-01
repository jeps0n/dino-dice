import { afterEach, describe, expect, it, vi } from 'vitest';
import { cabinetBounds, cabinetPointerX, unrotateCabinetBounds } from '../../src/layout/cabinetCoordinates';

afterEach(() => vi.unstubAllGlobals());

describe('Portrait landscape fallback coordinates', () => {
  it('recovers landscape dimensions and position from a counterclockwise rotation', () => {
    expect(unrotateCabinetBounds({ left: 50, top: 644, width: 40, height: 120 }, 844))
      .toEqual({ x: 80, y: 50, width: 120, height: 40 });
  });

  it('recovers a full rotated viewport', () => {
    expect(unrotateCabinetBounds({ left: 0, top: 0, width: 390, height: 844 }, 844))
      .toEqual({ x: 0, y: 0, width: 844, height: 390 });
  });

  it('preserves offsets introduced by safe areas', () => {
    expect(unrotateCabinetBounds({ left: 16, top: 47, width: 353, height: 789 }, 844))
      .toEqual({ x: 8, y: 16, width: 789, height: 353 });
  });

  it('maps portrait pointer movement toward the top to increasing landscape x', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    const element = { closest: (selector: string) => selector === '.mobile-cabinet'
      ? {} : { getBoundingClientRect: () => ({ left: 0, top: 0, height: 844 }) } } as unknown as Element;
    expect(cabinetPointerX(element, 100, 744)).toBe(100);
    expect(cabinetPointerX(element, 100, 544)).toBe(300);
  });

  it('accounts for an offset visible viewport in both orientations', () => {
    const element = { closest: (selector: string) => selector === '.mobile-cabinet'
      ? {} : { getBoundingClientRect: () => ({ left: 14, top: 20, height: 800 }) } } as unknown as Element;
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    expect(cabinetPointerX(element, 80, 720)).toBe(100);
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    expect(cabinetPointerX(element, 80, 720)).toBe(66);
  });

  it('does not rotate pointer coordinates in natural landscape', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    const element = { closest: () => null } as unknown as Element;
    expect(cabinetPointerX(element, 320, 200)).toBe(320);
  });
});

it('converts measured bounds in an offset mobile surface before applying orientation', () => {
  class TestRect {
    constructor(public x: number, public y: number, public width: number, public height: number) {}
    get left() { return this.x; }
    get top() { return this.y; }
  }
  vi.stubGlobal('DOMRect', TestRect);
  const surface = { getBoundingClientRect: () => new TestRect(14, 20, 390, 800) };
  const element = {
    getBoundingClientRect: () => new TestRect(64, 620, 40, 100),
    closest: (selector: string) => selector === '.mobile-experience' ? surface : {},
  } as unknown as Element;
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
  expect(cabinetBounds(element)).toMatchObject({ x: 100, y: 50, width: 100, height: 40 });
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  expect(cabinetBounds(element)).toMatchObject({ x: 50, y: 600, width: 40, height: 100 });
});
