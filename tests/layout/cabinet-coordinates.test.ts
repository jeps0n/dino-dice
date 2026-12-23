import { describe, expect, it } from 'vitest';
import { unrotateCabinetBounds } from '../../src/layout/cabinetCoordinates';

describe('Portrait landscape fallback coordinates', () => {
  it('recovers landscape dimensions and position from a clockwise rotation', () => {
    expect(unrotateCabinetBounds({ left: 300, top: 80, width: 40, height: 120 }, 390))
      .toEqual({ x: 80, y: 50, width: 120, height: 40 });
  });

  it('recovers a full rotated viewport', () => {
    expect(unrotateCabinetBounds({ left: 0, top: 0, width: 390, height: 844 }, 390))
      .toEqual({ x: 0, y: 0, width: 844, height: 390 });
  });

  it('preserves offsets introduced by safe areas', () => {
    expect(unrotateCabinetBounds({ left: 16, top: 47, width: 353, height: 789 }, 390))
      .toEqual({ x: 47, y: 21, width: 789, height: 353 });
  });
});
