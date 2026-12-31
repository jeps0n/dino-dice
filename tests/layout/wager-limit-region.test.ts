import { describe, expect, it } from 'vitest';
import { wagerLimitRegion } from '../../src/layout/useWagerLimitRegion';

describe('Measured wager-limit clearance', () => {
  for (const scale of [1, .76, .5, .42]) {
    it(`uses the actual boundaries at cabinet scale ${scale}`, () => {
      const board = { left: 200, right: 1400, top: 330, bottom: 600 };
      const available = { left: 1300, right: 1408, top: 280, bottom: 330 };
      const scaled = (rect: typeof board) => ({
        left: rect.left * scale + 30, right: rect.right * scale + 30,
        top: rect.top * scale + 12, bottom: rect.bottom * scale + 12,
      });
      const region = wagerLimitRegion(scaled(board), scaled(available), scale);
      expect(region.left).toBeCloseTo(1100, 8);
      expect(region.top).toBeCloseTo(-50, 8);
      expect(region.width).toBeCloseTo(108, 8);
      expect(region.height).toBeCloseTo(50, 8);
      expect(region.left + region.width / 2).toBeCloseTo(1154, 8);
      expect(region.top + region.height / 2).toBeCloseTo(-25, 8);
    });
  }
});
