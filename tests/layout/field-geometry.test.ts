import { describe, expect, it } from 'vitest';
import { fieldArchPosition, fieldInkCenter } from '../../src/layout/fieldGeometry';

describe('FIELD geometry', () => {
  it('mirrors all thirteen FIELD element centers', () => {
    for (let index = 0; index < 13; index++) {
      expect(fieldArchPosition(index, 13)).toBe(fieldArchPosition(12 - index, 13));
    }
    expect(fieldArchPosition(6, 13)).toBe(0);
    expect(fieldArchPosition(0, 13)).toBe(1);
  });
});

describe('Field ink sampling', () => {
  it('centers visible ink independently of its advance box', () => {
    const pixels = new Uint8ClampedArray(10 * 10 * 4);
    for (let y = 2; y <= 5; y++) for (let x = 3; x <= 6; x++) pixels[(y * 10 + x) * 4 + 3] = 255;
    expect(fieldInkCenter(pixels, 10, 10, 2, 1, 1)).toEqual({ x: 1.5, y: 1 });
  });

  it('rejects missing or edge-touching samples', () => {
    const pixels = new Uint8ClampedArray(4 * 4 * 4);
    expect(fieldInkCenter(pixels, 4, 4, 2, 1, 1)).toBeNull();
    pixels[3] = 255;
    expect(fieldInkCenter(pixels, 4, 4, 2, 1, 1)).toBeNull();
  });
});

it('ignores faint edge noise and maps high-density ink to CSS coordinates', () => {
  const pixels = new Uint8ClampedArray(10 * 10 * 4);
  pixels[3] = 31;
  pixels[(3 * 10 + 2) * 4 + 3] = 32;
  pixels[(5 * 10 + 4) * 4 + 3] = 255;
  expect(fieldInkCenter(pixels, 10, 10, 2, 1, 1)).toEqual({ x: .75, y: 1.25 });
});
