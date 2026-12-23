import { describe, expect, it } from 'vitest';
import { fieldArchPosition } from '../../src/layout/fieldGeometry';

describe('FIELD geometry', () => {
  it('mirrors all thirteen FIELD element centers', () => {
    for (let index = 0; index < 13; index++) {
      expect(fieldArchPosition(index, 13)).toBe(fieldArchPosition(12 - index, 13));
    }
    expect(fieldArchPosition(6, 13)).toBe(0);
    expect(fieldArchPosition(0, 13)).toBe(1);
  });
});
