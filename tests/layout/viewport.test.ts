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
  ])('uses the same composition in either direction at %i × %i', (width, height) => {
    const native = fitMobileViewport(width, height);
    const portrait = fitMobileViewport(height, width);
    expect(portrait).toEqual(native);
    const gutter = (width - native.renderedWidth) / 2;
    expect(gutter + 0.00001).toBeGreaterThanOrEqual(
      native.exitWidth + native.exitGap + MOBILE_EXIT.edgeClearance,
    );
    expect(native.exitWidth).toBeGreaterThanOrEqual(MOBILE_EXIT.minimumWidth - 0.00001);
    const original = fitViewport(width, height);
    expect(native.logicalWidth).toBe(original.logicalWidth);
    expect(native.logicalHeight).toBe(original.logicalHeight);
  });

  it('keeps the original native scale when the exit fits by adapting to the gutter', () => {
    const native = fitMobileViewport(844, 390);
    expect(native.scale).toBe(fitViewport(844, 390).scale);
    expect(native.exitWidth).toBeLessThan(MOBILE_EXIT.maximumWidth);
  });

  it('reuses an actual native landscape measurement when portrait has extra room', () => {
    const reference = { width: 844, height: 320 };
    const native = fitMobileViewport(reference.width, reference.height);
    const portrait = fitMobileViewport(390, 844, reference);
    expect(portrait.scale).toBe(native.scale);
    expect(portrait.logicalWidth).toBe(native.logicalWidth);
    expect(portrait.logicalHeight).toBe(native.logicalHeight);
    expect(portrait.exitWidth).toBe(native.exitWidth);
  });

  it('does not estimate an unmeasured landscape browser bar on portrait-first launch', () => {
    expect(fitMobileViewport(390, 764)).toEqual(fitMobileViewport(764, 390));
  });

  it('fits a smaller visible rectangle without altering its logical geometry', () => {
    const reference = { width: 844, height: 390 };
    const native = fitMobileViewport(reference.width, reference.height);
    const smaller = fitMobileViewport(320, 781, reference);
    expect(smaller.scale).toBeLessThan(native.scale);
    expect(smaller.logicalWidth).toBe(native.logicalWidth);
    expect(smaller.logicalHeight).toBe(native.logicalHeight);
    expect(smaller.renderedWidth / smaller.logicalWidth).toBeCloseTo(smaller.renderedHeight / smaller.logicalHeight);
  });

  it.each([[640, 280], [568, 320], [402, 874], [874, 320]])(
    'contains the exit in the actual visible rectangle %i × %i', (width, height) => {
      const fit = fitMobileViewport(width, height);
      const gutter = (Math.max(width, height) - fit.renderedWidth) / 2;
      expect(gutter + .001).toBeGreaterThanOrEqual(fit.exitWidth + fit.exitGap + MOBILE_EXIT.edgeClearance);
      expect(fit.renderedHeight).toBeLessThan(Math.min(width, height));
    },
  );
});
