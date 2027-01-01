import { describe, expect, it } from 'vitest';
import { fitViewport, fitMobileViewport, fitMobileLandscapeDialog, fitPocketDialog, MOBILE_EXIT, OUTER_HEADER, MOBILE_CABINET, VIEWPORT, commonMobileEnvelope } from '../../src/layout/viewport';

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
      expect(top + fit.scale * (OUTER_HEADER.height / 2 - MOBILE_EXIT.rise - MOBILE_EXIT.size / 2))
        .toBeGreaterThanOrEqual(MOBILE_EXIT.edgeClearance * fit.scale - .000001);
      expect(fit.renderedHeight).toBeLessThanOrEqual(height);
    },
  );

  it('finds the maximum common bounds of measured unequal orientations', () => {
    const areas = [{ width: 832, height: 360 }, { width: 440, height: 752 }];
    const envelope = commonMobileEnvelope(areas)!;
    expect(envelope).toEqual({ width: 752, height: 360 });
    expect(commonMobileEnvelope([...areas].reverse())).toEqual(envelope);
    const fits = areas.map(({width,height}) => fitMobileViewport(width,height,envelope));
    expect(fits[0].scale).toBe(fits[1].scale);
    expect(fits[0].renderedWidth).toBe(fits[1].renderedWidth);
    expect(fits[0].renderedHeight).toBe(fits[1].renderedHeight);
    expect(fits[0].scale).toBeCloseTo(Math.min(744 / 1580, 352 / 730), 10);
  });

  it('does not guess unvisited orientation or fixed chrome dimensions', () => {
    expect(commonMobileEnvelope([])).toBeUndefined();
    expect(commonMobileEnvelope([{width: 440, height: 956}])).toEqual({width: 956, height: 440});
    expect(commonMobileEnvelope([{width: 832, height: 360}])).toEqual({width: 832, height: 360});
  });

  it('recovers when current visible dimensions return', () => {
    const envelope = commonMobileEnvelope([{width:832,height:360},{width:440,height:752}]);
    const initial = fitMobileViewport(832,360,envelope);
    expect(fitMobileViewport(640,235,envelope).scale).toBeLessThan(initial.scale);
    expect(fitMobileViewport(832,360,envelope)).toEqual(initial);
  });

  it('allows the maximum fitting scale when browser chrome is absent', () => {
    const full = commonMobileEnvelope([{width:956,height:440}]);
    const tab = commonMobileEnvelope([{width:832,height:360}]);
    expect(fitMobileViewport(956,440,full).scale).toBeGreaterThan(fitMobileViewport(956,440,tab).scale);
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
    const envelope = commonMobileEnvelope([{width:832,height:360},{width:440,height:752}]);
    const initial = fitMobileViewport(832, 360, envelope);
    for (const [width, height] of [[100, 200], [832, 235], [440, 752], [832, 360]]) {
      expect(fitMobileViewport(width, height, envelope).scale).toBeLessThanOrEqual(initial.scale);
    }
    expect(fitMobileViewport(832, 360, envelope)).toEqual(initial);
  });
});

describe('Landscape overlay fit', () => {
  it('fits landscape overlays in either orientation', () => {
    expect(fitMobileLandscapeDialog(832, 360)).toBe(fitMobileLandscapeDialog(360, 832));
  });

  it('does not grow or shrink with transient chrome when stable bounds are unchanged', () => {
    const stable = { width: 440, height: 752 };
    expect(fitMobileLandscapeDialog(440, 956, stable)).toEqual(fitMobileLandscapeDialog(440, 752, stable));
  });

  it('fits a genuinely smaller visible rectangle and recovers independently', () => {
    const stable = { width: 440, height: 752 };
    const normal = fitMobileLandscapeDialog(440, 800, stable);
    expect(fitMobileLandscapeDialog(320, 700, stable)).toBeLessThan(normal);
    expect(fitMobileLandscapeDialog(440, 800, stable)).toEqual(normal);
  });

  it('ignores stale bounds from the other orientation', () => {
    expect(fitMobileLandscapeDialog(440, 752, { width: 832, height: 360 })).toEqual(fitMobileLandscapeDialog(440, 752));
  });
});

describe('Independent upright Pocket fit', () => {
  const insets = { left: 0, right: 0, top: 0, bottom: 0 };
  const dialog = { width: 460, height: 480 };
  const fit = (width: number, height: number) =>
    fitPocketDialog({ width, height, left: 0, top: 0 }, insets, dialog);

  it('uses the actual footprint instead of a larger assumed height', () => {
    expect(fit(832, 360).scale).toBeCloseTo(344 / 480);
    expect(fit(832, 360).scale).toBeGreaterThan(344 / VIEWPORT.maximumDialogHeight);
  });

  it('restores the original portrait scale regardless of earlier orientation measurements', () => {
    const portrait = fit(440, 956);
    expect(portrait.scale * dialog.width).toBeCloseTo(424);
    expect(fit(832, 360).scale).toBeLessThan(portrait.scale);
    expect(fit(440, 956)).toEqual(portrait);
    const envelope = commonMobileEnvelope([{ width: 832, height: 360 }, { width: 440, height: 752 }])!;
    expect(fitMobileViewport(440, 956, envelope).scale).toBeLessThan(fitMobileViewport(440, 956).scale);
    expect(fit(440, 956)).toEqual(portrait);
  });

  it('uses the visible rectangle at nonzero offsets with asymmetric safe insets', () => {
    const bounds = { width: 350, height: 740, left: 20, top: 40 };
    const safe = { left: 12, right: 4, top: 22, bottom: 8 };
    const result = fitPocketDialog(bounds, safe, dialog);
    expect(result.scale * dialog.width).toBeCloseTo(318);
    expect(result.centerX).toBe(199);
    expect(result.centerY).toBe(417);
  });

  it('adapts to a taller dialog without losing containment', () => {
    const result = fitPocketDialog({ width: 832, height: 360, left: 0, top: 0 },
      insets, { width: 460, height: 502 });
    expect(result.scale * 502).toBeCloseTo(344);
    expect(result.centerY).toBe(180);
  });

  it('does not enlarge beyond the native footprint and keeps short viewports contained', () => {
    expect(fit(1000, 1000).scale).toBe(1);
    expect(fit(800, 240).scale * dialog.height).toBeCloseTo(224);
  });
});
