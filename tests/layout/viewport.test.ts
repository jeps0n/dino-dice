import { describe, expect, it } from 'vitest';
import { fitViewport, fitMobileViewport, MOBILE_EXIT, VIEWPORT } from '../../src/layout/viewport';

const VIEWPORTS = [
  [1920, 1149], [1920, 928], [1920, 1080], [1440, 900], [1366, 768],
  [1280, 720], [1100, 768], [1024, 768], [800, 600],
  [844, 390], [390, 844], [350, 740], [320, 480], [240, 160],
] as const;
describe('Single-viewport full-board fit', () => {
  it.each(VIEWPORTS)('contains its logical viewport on %i × %i', (width, height) => {
    const fit = fitViewport(width,height);
    expect(fit.scale).toBeGreaterThan(0);
    expect(fit.scale).toBeLessThanOrEqual(1);
    expect(fit.logicalWidth).toBeGreaterThanOrEqual(VIEWPORT.minimumWidth - 0.001);
    expect(fit.logicalHeight).toBeGreaterThanOrEqual(VIEWPORT.minimumHeight - 0.001);
    expect(fit.logicalWidth).toBeLessThanOrEqual(VIEWPORT.maximumWidth);
    expect(fit.logicalHeight).toBeLessThanOrEqual(VIEWPORT.maximumHeight);
    expect(fit.renderedWidth).toBeLessThanOrEqual(width);
    expect(fit.renderedHeight).toBeLessThanOrEqual(height);
    expect(fit.renderedWidth / fit.logicalWidth).toBeCloseTo(fit.renderedHeight / fit.logicalHeight);
    expect(fit.modalScale * VIEWPORT.maximumDialogWidth).toBeLessThanOrEqual(width);
    expect(fit.modalScale * VIEWPORT.maximumDialogHeight).toBeLessThanOrEqual(height);
  });
  it('does not shrink a normal desktop unnecessarily', () => {
    expect(fitViewport(1440,900)).toMatchObject({scale:1, logicalWidth:1267.2, logicalHeight:868});
  });
  it('caps the logical board on large monitors', () => {
    expect(fitViewport(3840,2160)).toMatchObject({scale:1, logicalWidth:1580, logicalHeight:1013});
  });
  it('maintains containment across a dense width/height matrix', () => {
    for(let width=240;width<=2560;width+=41) {
      for(let height=160;height<=1600;height+=37) {
        const fit=fitViewport(width,height);
        if(fit.renderedWidth>width || fit.renderedHeight>height || fit.scale<=0 || fit.scale>1)
          throw new Error(`Containment failure at ${width}×${height}`);
      }
    }
  });
});

describe('One mobile landscape composition', () => {
  it.each([
    [667, 375], [844, 390], [1024, 768], [1400, 360],
  ])('keeps the right-side exit and identical rotated composition at %i × %i', (width, height) => {
    const native = fitMobileViewport(width, height, width, height, false);
    const portrait = fitMobileViewport(width, height, height, width, true);
    expect(portrait).toEqual(native);
    const gutter = (width - native.renderedWidth) / 2;
    expect(gutter + 0.00001).toBeGreaterThanOrEqual(
      MOBILE_EXIT.width + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance,
    );
    const original = fitViewport(width, height);
    expect(native.logicalWidth).toBe(original.logicalWidth);
    expect(native.logicalHeight).toBe(original.logicalHeight);
    expect(native.scale).toBeLessThanOrEqual(original.scale);
  });

  it('caps portrait scale at the measured landscape scale even with more room', () => {
    const native = fitMobileViewport(844, 320, 844, 390, false);
    const portrait = fitMobileViewport(844, 390, 390, 844, true, native.scale);
    expect(portrait.scale).toBe(native.scale);
    expect(portrait.logicalWidth).toBe(native.logicalWidth);
    expect(portrait.logicalHeight).toBe(native.logicalHeight);
  });

  it('conservatively fits a portrait-first launch with browser chrome', () => {
    const portrait = fitMobileViewport(764, 390, 390, 844, true);
    const native = fitMobileViewport(844, 310, 844, 390, false);
    expect(portrait.scale).toBeLessThanOrEqual(native.scale);
    expect(portrait.logicalWidth).toBe(native.logicalWidth);
    expect(portrait.logicalHeight).toBe(native.logicalHeight);
  });

  it('allows only uniform downscaling when the safe area becomes smaller', () => {
    const native = fitMobileViewport(844, 390, 844, 390, false);
    const smaller = fitMobileViewport(781, 361, 844, 390, true, native.scale);
    expect(smaller.scale).toBeLessThan(native.scale);
    expect(smaller.logicalWidth).toBe(native.logicalWidth);
    expect(smaller.logicalHeight).toBe(native.logicalHeight);
    expect(smaller.renderedWidth / smaller.logicalWidth).toBeCloseTo(smaller.renderedHeight / smaller.logicalHeight);
  });
});
