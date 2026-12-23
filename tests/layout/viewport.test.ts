import { describe, expect, it } from 'vitest';
import { fitViewport, fitMobileViewport, MOBILE_EXIT, MOBILE_CABINET, VIEWPORT, mobileScreenEnvelope, commonMobileEnvelope, mobileCabinetOffset } from '../../src/layout/viewport';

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
    'preserves every logical dimension and square exit at %i × %i', (width, height) => {
      const fit = fitMobileViewport(width, height);
      expect(fitMobileViewport(height, width)).toEqual(fit);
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
    const requiredWidth = MOBILE_CABINET.width + 2 * (MOBILE_EXIT.size + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance);
    expect(fits[0].scale).toBeCloseTo(screen.width / requiredWidth, 10);
  });

  it('uses a symmetric intersection, not first or last orientation priority', () => {
    const screen = mobileScreenEnvelope(956, 440, false);
    const first = commonMobileEnvelope(commonMobileEnvelope(screen, 832, 325), 440, 753);
    const second = commonMobileEnvelope(commonMobileEnvelope(screen, 440, 753), 832, 325);
    expect(first).toEqual(second);
    expect(first).toEqual({width:753, height:325});
    expect(fitMobileViewport(832,325,first).scale).toEqual(fitMobileViewport(440,753,second).scale);
  });

  it('never grows after a larger rectangle if a smaller common bound was measured', () => {
    const common = commonMobileEnvelope(mobileScreenEnvelope(956,440,false), 820,325);
    expect(fitMobileViewport(956,440,common).scale).toBe(fitMobileViewport(325,820,common).scale);
    expect(fitMobileViewport(956,440).scale).toBeGreaterThan(fitMobileViewport(956,440,common).scale);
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


describe('Shared mobile screen anchor', () => {
  const screen = { width: 956, height: 440 };
  const envelope = mobileScreenEnvelope(screen.width, screen.height, true);

  it('aligns the measured phone browser rectangles without changing scale', () => {
    const landscape = { width: 832, height: 360 };
    const portrait = { width: 440, height: 752 };
    const a = fitMobileViewport(landscape.width, landscape.height, envelope);
    const b = fitMobileViewport(portrait.width, portrait.height, envelope);
    expect(a.scale).toBe(b.scale);
    const offset = (visible: typeof landscape, fit: typeof a, rotated: boolean) =>
      mobileCabinetOffset(screen, { ...visible, centerX: 0, centerY: 0 }, fit, rotated, true);
    const natural = offset(landscape, a, false);
    const rotated = offset(portrait, b, true);
    expect(natural.x).toBeCloseTo(40);
    expect(natural.y).toBeCloseTo(0);
    expect(rotated.x).toBeCloseTo(0);
    expect(rotated.y).toBeCloseTo(20);
    // The measured physical visible centers, expressed in landscape coordinates.
    expect(478 + natural.x).toBeCloseTo(518 + rotated.x);
    expect(240 + natural.y).toBeCloseTo(220 + rotated.y);
  });

  it('clamps the anchor within a smaller actual viewport without changing the fit', () => {
    const safe = { width: 700, height: 300, centerX: 25, centerY: 15 };
    const fit = fitMobileViewport(safe.width, safe.height, envelope);
    const offset = mobileCabinetOffset(screen, safe, fit, false, true);
    const gutter = fit.scale * (MOBILE_EXIT.size + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance);
    expect(Math.abs(offset.x) + fit.renderedWidth / 2 + gutter).toBeLessThanOrEqual(safe.width / 2 + .00001);
    expect(Math.abs(offset.y) + fit.renderedHeight / 2).toBeLessThanOrEqual(safe.height / 2);
  });

  it('does not alter non-phone-browser or fullscreen positioning', () => {
    const safe = { ...screen, centerX: 0, centerY: 0 };
    expect(mobileCabinetOffset(screen, safe, fitMobileViewport(956, 440), false, false))
      .toEqual({ x: 0, y: 0 });
  });
});
