import { describe, expect, it } from 'vitest';
import { isMobileDevice } from '../../src/mobile/device';

describe('Mobile launch device detection', () => {
  it.each([
    ['desktop Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 0, undefined, false],
    ['touch laptop', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 10, { mobile: false }, false],
    ['desktop Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0, undefined, false],
    ['desktop Linux', 'Mozilla/5.0 (X11; Linux x86_64)', 'Linux x86_64', 0, undefined, false],
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'iPhone', 5, undefined, true],
    ['iPad with desktop UA', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5, undefined, true],
    ['iPad', 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)', 'iPad', 5, undefined, true],
    ['Android phone', 'Mozilla/5.0 (Linux; Android 15; Mobile)', 'Linux armv8l', 5, { mobile: true }, true],
    ['Android tablet', 'Mozilla/5.0 (Linux; Android 15; Tablet)', 'Linux armv8l', 5, { mobile: false }, true],
    ['client hint', 'Mozilla/5.0', '', 5, { mobile: true }, true],
  ] as const)('%s', (_name, userAgent, platform, maxTouchPoints, userAgentData, mobile) => {
    expect(isMobileDevice({ userAgent, platform, maxTouchPoints, userAgentData })).toBe(mobile);
  });
});
