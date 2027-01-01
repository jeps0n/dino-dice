import { describe, expect, it } from 'vitest';
import { normalizeTokens, postTokens, tokenUnits } from '../../src/game/tokens';

describe('Token accounting precision', () => {
  it('posts a half-cent upward without rounding the preceding ledger tick upward', () => {
    expect(postTokens(1.005)).toBe(1.01);
    expect(postTokens(1.005 - 1 / 12000)).toBe(1);
    expect(postTokens(1.005 + 1 / 12000)).toBe(1.01);
  });

  it('preserves exact fractional odds and commission across mixed ledger amounts', () => {
    const gross = normalizeTokens(2 / 3);
    const commission = normalizeTokens(1 / 30);
    const net = normalizeTokens(gross - commission);
    expect(tokenUnits(net)).toBe(7600);
    expect(tokenUnits(net + net + net)).toBe(22800);
    expect(postTokens(net * 3)).toBe(1.90);
    expect(tokenUnits(postTokens(net) * 3)).toBe(22680);
  });
});
