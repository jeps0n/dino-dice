import { describe, expect, it } from 'vitest';
import { fitViewport, fitMobileViewport, fitMobileDialogs, MOBILE_EXIT, OUTER_HEADER, MOBILE_CABINET, VIEWPORT, commonMobileEnvelope } from '../../src/layout/viewport';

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

describe('Independent mobile dialog fit', () => {
  it('fits upright Pocket and landscape dialogs in their own orientation', () => {
    const landscape = fitMobileDialogs(832, 360);
    const portrait = fitMobileDialogs(360, 832);
    expect(landscape.landscape).toBe(portrait.landscape);
    expect(portrait.pocket).toBeGreaterThan(landscape.pocket);
    expect(portrait.pocket * VIEWPORT.maximumDialogWidth).toBeLessThan(360);
    expect(portrait.pocket * VIEWPORT.maximumDialogHeight).toBeLessThan(832);
  });

  it('does not shrink when browser chrome expands the visible rectangle', () => {
    const stable = { width: 440, height: 752 };
    expect(fitMobileDialogs(440, 956, stable)).toEqual(fitMobileDialogs(440, 752, stable));
  });

  it('fits a genuinely narrower visible rectangle and recovers independently', () => {
    const stable = { width: 440, height: 752 };
    const normal = fitMobileDialogs(440, 800, stable);
    expect(fitMobileDialogs(320, 700, stable).pocket).toBeLessThan(normal.pocket);
    expect(fitMobileDialogs(440, 800, stable)).toEqual(normal);
  });

  it('ignores stale bounds from the other orientation', () => {
    expect(fitMobileDialogs(440, 752, { width: 832, height: 360 })).toEqual(fitMobileDialogs(440, 752));
  });

  it('does not inherit the smaller cabinet envelope from another orientation', () => {
    const envelope = commonMobileEnvelope([{ width: 832, height: 360 }, { width: 440, height: 752 }])!;
    expect(fitMobileViewport(440, 956, envelope).scale).toBeLessThan(fitMobileViewport(440, 956).scale);
    expect(fitMobileDialogs(440, 752).pocket).toBeCloseTo(424 / 460);
  });
});
