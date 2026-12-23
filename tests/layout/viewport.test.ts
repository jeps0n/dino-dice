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
    [667, 375], [844, 390], [874, 402], [932, 430], [1024, 768], [1400, 360],
  ])('fits an identical landscape composition when either edge is down at %i × %i', (width, height) => {
    const native = fitMobileViewport(width, height);
    expect(fitMobileViewport(height, width)).toEqual(native);
    const gutter = (width - native.renderedWidth) / 2;
    const required = native.scale * (MOBILE_EXIT.width + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance);
    expect(gutter + .00001).toBeGreaterThanOrEqual(required);
    const original = fitViewport(width, height);
    expect(native.logicalWidth).toBe(original.logicalWidth);
    expect(native.logicalHeight).toBe(original.logicalHeight);
    expect(native.scale).toBeLessThanOrEqual(original.scale);
    expect(native.renderedHeight).toBeLessThanOrEqual(height);
  });

  it('keeps the native cabinet scale when there is clearance for the proportional exit', () => {
    expect(fitMobileViewport(844, 390).scale).toBe(fitViewport(844, 390).scale);
    expect(fitMobileViewport(874, 402).scale).toBe(fitViewport(874, 402).scale);
  });

  it.each([[640, 280], [568, 320], [402, 874], [874, 320]])(
    'fits the same exit geometry in both orientations of a visible rectangle %i × %i', (width, height) => {
      const fit = fitMobileViewport(width, height);
      expect(fitMobileViewport(height, width)).toEqual(fit);
      const gutter = (Math.max(width, height) - fit.renderedWidth) / 2;
      expect(gutter + .001).toBeGreaterThanOrEqual(
        (MOBILE_EXIT.width + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance) * fit.scale,
      );
    },
  );

  it('does not depend on which orientation was displayed before a resize', () => {
    const first = fitMobileViewport(820, 325);
    fitMobileViewport(402, 874);
    expect(fitMobileViewport(325, 820)).toEqual(first);
    expect(fitMobileViewport(874, 402)).toEqual(fitMobileViewport(402, 874));
  });

  it('uses the same cabinet scale for every exit dimension', () => {
    for (const [width, height] of [[667,375], [844,390], [874,402], [320,240]]) {
      const fit = fitMobileViewport(width, height);
      expect(fit.renderedWidth / fit.logicalWidth).toBeCloseTo(fit.scale);
      expect(fit.renderedHeight / fit.logicalHeight).toBeCloseTo(fit.scale);
      const marginAbove = (height - fit.renderedHeight) / 2;
      expect(marginAbove + 35 * fit.scale / 2 - MOBILE_EXIT.height * fit.scale / 2).toBeGreaterThanOrEqual(0);
    }
  });
});
