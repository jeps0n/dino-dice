import { cabinetBounds } from '../layout/cabinetCoordinates';
import { isBonusBet, type BetId } from '../game/bets';

export interface Position { x: number; y: number }
export interface PaymentAnchor {
  stake: Position;
  profit: Position;
}
export interface PaymentGeometry {
  source: Position;
  meter: Position;
  diameter: number;
  anchors: Partial<Record<BetId, PaymentAnchor>>;
  frame: DOMRect;
}

function center(rect: DOMRect): Position {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function clamp(value: number, low: number, high: number): number {
  return high < low ? (low + high) / 2 : Math.max(low, Math.min(high, value));
}

/** Prefer the vacant half of each wager, with a mirrored direction determined
 * by the actual pre-roll chip anchor. Small regions allow intentional overlap. */
export function adjacentPayment(rect: DOMRect, stake: Position, diameter: number): Position {
  const middle = center(rect);
  const inset = diameter / 2 + 2;
  const horizontalRoom = rect.width - diameter;
  const verticalRoom = rect.height - diameter;
  const direction = stake.x <= middle.x ? 1 : -1;
  if (horizontalRoom >= verticalRoom) {
    return {
      x: clamp(stake.x + direction * (diameter + 3), rect.left + inset, rect.right - inset),
      y: clamp(stake.y, rect.top + inset, rect.bottom - inset),
    };
  }
  return {
    x: clamp(stake.x, rect.left + inset, rect.right - inset),
    y: clamp(stake.y + (stake.y <= middle.y ? 1 : -1) * (diameter + 3), rect.top + inset, rect.bottom - inset),
  };
}

function bounds(element: Element | null | undefined): DOMRect | undefined {
  return element ? cabinetBounds(element) : undefined;
}

export function capturePaymentGeometry(ids: readonly BetId[]): PaymentGeometry | null {
  const frame = bounds(document.querySelector('.app-shell'));
  const meter = bounds(document.querySelector('.game-tokens .recessed-display'));
  const source = bounds(document.querySelector('.upper-deck > :first-child'));
  if (!frame || !meter || !source) return null;
  const chip = bounds(document.querySelector('.wager-token'));
  const diameter = chip?.width ?? 24 * frame.width / 1100;
  const anchors: PaymentGeometry['anchors'] = {};
  const hidden = ids.filter(id => !document.querySelector(`[data-bet="${id}"]`));
  function tabFor(id: BetId) {
    return id.startsWith('hop-') ? '#specialty-tab-hop' : '#specialty-tab-classic';
  }
  for (const id of ids) {
    const zone = document.querySelector(`[data-bet="${id}"]`);
    const token = zone?.querySelector('.wager-token');
    // A hidden wager is represented through its persistent specialty tab.
    const rect = bounds(zone)
      ?? bounds(document.querySelector(tabFor(id)));
    if (!rect) continue;
    const stake = center(bounds(token) ?? rect);
    if (!zone) {
      const group = hidden.filter(candidate => tabFor(candidate) === tabFor(id));
      stake.x = rect.left + rect.width * (group.indexOf(id) + 1) / (group.length + 1);
    }
    // The bonus disc is only the stake target; its bone row provides the
    // adjacent payout space without moving the wager or touching the labels.
    const payoutArea = isBonusBet(id) ? bounds(zone?.closest('.bonus-bone-wrap')) ?? rect : rect;
    anchors[id] = { stake, profit: adjacentPayment(payoutArea, stake, diameter) };
  }
  return { source: center(source), meter: center(meter), diameter, anchors, frame };
}

export function interpolatePosition(from: Position, to: Position, amount: number): Position {
  return { x: from.x + (to.x - from.x) * amount, y: from.y + (to.y - from.y) * amount };
}
