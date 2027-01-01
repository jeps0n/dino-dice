import { afterEach, describe, expect, it, vi } from 'vitest';
import { capturePaymentGeometry } from '../../src/presentation/paymentGeometry';
import type { BetId } from '../../src/game/bets';

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;

function element(box: DOMRect, parent?: Element, token?: Element): Element {
  return {
    getBoundingClientRect: () => box,
    closest: (selector: string) => selector === '.bonus-bone-wrap' ? parent ?? null : null,
    querySelector: (selector: string) => selector === '.wager-token' ? token ?? null : null,
  } as unknown as Element;
}

function capture(id: BetId, zone?: Element, tab?: Element) {
  const entries: Record<string, Element | undefined> = {
    '.app-shell': element(rect(0, 0, 1100, 600)),
    '.game-tokens .recessed-display': element(rect(900, 0, 100, 40)),
    '.upper-deck > :first-child': element(rect(0, 40, 180, 140)),
    '.wager-token': element(rect(0, 0, 24, 24)),
    [`[data-bet="${id}"]`]: zone,
    [id.startsWith('hop-') ? '#specialty-tab-hop' : '#specialty-tab-classic']: tab,
  };
  vi.stubGlobal('document', { querySelector: (selector: string) => entries[selector] ?? null });
  return capturePaymentGeometry([id])!.anchors[id]!;
}

afterEach(() => vi.unstubAllGlobals());

describe('Payout landing areas', () => {
  it.each(['bonus-small', 'bonus-all', 'bonus-tall'] as const)('separates the %s profit from its returned stake', id => {
    const stake = element(rect(88, 88, 24, 24));
    const bone = element(rect(30, 80, 140, 40));
    const disc = element(rect(84, 84, 32, 32), bone, stake);
    expect(capture(id, disc)).toEqual({ stake: { x: 100, y: 100 }, profit: { x: 127, y: 100 } });
  });

  it('does not move the normal wager anchor or change its adjacent payment', () => {
    const zone = element(rect(0, 80, 100, 40), undefined, element(rect(62, 88, 24, 24)));
    expect(capture('place-4', zone)).toEqual({ stake: { x: 74, y: 100 }, profit: { x: 47, y: 100 } });
  });

  it.each(['hop-3-3', 'hard-6'] as const)('preserves the hidden %s tab destination', id => {
    expect(capture(id, undefined, element(rect(20, 60, 120, 34))))
      .toEqual({ stake: { x: 80, y: 77 }, profit: { x: 107, y: 77 } });
  });
});

describe('Concurrent payment geometry', () => {
  it('assigns distinct hidden-hop anchors while preserving the visible wager token center', () => {
    const entries: Record<string, Element> = {
      '.app-shell': element(rect(0, 0, 1100, 600)),
      '.game-tokens .recessed-display': element(rect(900, 0, 100, 40)),
      '.upper-deck > :first-child': element(rect(0, 40, 180, 140)),
      '.wager-token': element(rect(0, 0, 24, 24)),
      '#specialty-tab-hop': element(rect(20, 60, 120, 34)),
      '[data-bet="place-4"]': element(rect(0, 120, 100, 40), undefined, element(rect(62, 128, 24, 24))),
    };
    vi.stubGlobal('document', { querySelector: (selector: string) => entries[selector] ?? null });
    const geometry = capturePaymentGeometry(['hop-3-3', 'place-4', 'hop-1-6'])!;
    expect(geometry.diameter).toBe(24);
    expect(geometry.anchors['hop-3-3']?.stake).toEqual({ x: 60, y: 77 });
    expect(geometry.anchors['hop-1-6']?.stake).toEqual({ x: 100, y: 77 });
    expect(geometry.anchors['place-4']?.stake).toEqual({ x: 74, y: 140 });
  });

  it('does not fabricate payment positions when a required cabinet reference is absent', () => {
    const entries: Record<string, Element> = {
      '.app-shell': element(rect(0, 0, 1100, 600)),
      '.upper-deck > :first-child': element(rect(0, 40, 180, 140)),
    };
    vi.stubGlobal('document', { querySelector: (selector: string) => entries[selector] ?? null });
    expect(capturePaymentGeometry(['field'])).toBeNull();
  });
});
