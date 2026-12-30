import { describe, expect, it } from 'vitest';
import { fitViewport, fitMobileViewport, MOBILE_EXIT, MOBILE_CABINET, VIEWPORT, mobileScreenEnvelope } from '../../src/layout/viewport';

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

describe('One fixed mobile composition', () => {
  it.each([[667, 375], [844, 390], [874, 402], [932, 430], [1024, 768], [1400, 360]])(
    'preserves every logical dimension and square native exit at %i × %i', (width, height) => {
      const fit = fitMobileViewport(width, height, undefined, true);
      expect(fitMobileViewport(height, width, undefined, true)).toEqual(fit);
      expect(fit.logicalWidth).toBe(MOBILE_CABINET.width);
      expect(fit.logicalHeight).toBe(MOBILE_CABINET.height);
      const gutter = (width - fit.renderedWidth) / 2;
      expect(gutter + .000001).toBeGreaterThanOrEqual(
        fit.scale * (MOBILE_EXIT.size + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance),
      );
      const top = (height - fit.renderedHeight) / 2;
      expect(top + fit.scale * (35 / 2 - MOBILE_EXIT.rise - MOBILE_EXIT.size / 2))
        .toBeGreaterThanOrEqual(MOBILE_EXIT.edgeClearance * fit.scale - .000001);
      expect(fit.renderedHeight).toBeLessThanOrEqual(height);
    },
  );

  it('fits all three unequal phone browser rectangles at the same maximum scale', () => {
    const screen = mobileScreenEnvelope(440, 956, true);
    expect(screen).toEqual(mobileScreenEnvelope(956, 440, true));
    const areas = [[832, 360], [832, 360], [440, 753]] as const;
    const fits = areas.map(([w,h]) => fitMobileViewport(w,h,screen));
    expect(fits[0]).toEqual(fits[1]);
    expect(fits[2].scale).toBe(fits[0].scale);
    expect(fits[2].renderedWidth).toBe(fits[0].renderedWidth);
    expect(fits[2].renderedHeight).toBe(fits[0].renderedHeight);
    expect(fits[0].scale).toBeCloseTo((screen.width - 2 * MOBILE_CABINET.edgeClearance) / MOBILE_CABINET.width, 10);
  });

  it('restores the same scale after a temporary smaller rectangle', () => {
    const screen = mobileScreenEnvelope(956,440,true);
    const original = fitMobileViewport(832,360,screen);
    expect(fitMobileViewport(640,235,screen).scale).toBeLessThan(original.scale);
    expect(fitMobileViewport(832,360,screen)).toEqual(original);
    expect(fitMobileViewport(440,752,screen).scale).toBe(original.scale);
  });

  it('fits a smaller actual rectangle without altering the screen envelope', () => {
    const screen = mobileScreenEnvelope(956,440,false);
    const original = fitMobileViewport(956,440,screen);
    expect(fitMobileViewport(820,325,screen).scale).toBeLessThan(original.scale);
    expect(fitMobileViewport(956,440,screen)).toEqual(original);
  });

  it('does not reserve browser chrome in fullscreen or standalone mode', () => {
    const full = mobileScreenEnvelope(956,440,false);
    expect(full).toEqual({width:956,height:440});
    expect(fitMobileViewport(956,440,full).scale)
      .toBeGreaterThan(fitMobileViewport(956,440,mobileScreenEnvelope(956,440,true)).scale);
  });

  it.each([[640, 280], [568, 320], [402, 874], [874, 320]])(
    'contains the composition at narrow visible dimensions %i × %i', (width,height) => {
      const fit = fitMobileViewport(width,height);
      expect(fitMobileViewport(height,width)).toEqual(fit);
      expect(fit.scale).toBeGreaterThan(0);
      expect(fit.renderedWidth).toBeLessThanOrEqual(Math.max(width,height));
      expect(fit.renderedHeight).toBeLessThanOrEqual(Math.min(width,height));
    },
  );
});



describe('Ordinary browser cabinet fit', () => {
  it('does not reserve an exit gutter outside native fullscreen', () => {
    const browser = fitMobileViewport(832, 360);
    const native = fitMobileViewport(832, 360, undefined, true);
    expect(browser.scale).toBeGreaterThan(native.scale);
    expect(browser.scale).toBeCloseTo(Math.min((832 - 8) / 1580, (360 - 8) / 730));
  });

  it('recovers from repeated transient viewport changes without a historical minimum', () => {
    const envelope = mobileScreenEnvelope(956, 440, true);
    const initial = fitMobileViewport(832, 360, envelope);
    for (const [width, height] of [[100, 200], [832, 235], [440, 752], [832, 360]]) {
      expect(fitMobileViewport(width, height, envelope).scale).toBeLessThanOrEqual(initial.scale);
    }
    expect(fitMobileViewport(832, 360, envelope)).toEqual(initial);
  });
});
