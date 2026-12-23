import type { GameState } from '../game/state';
import { paymentPlan } from './paymentPlan';
import type { PaymentGeometry } from './paymentGeometry';
import { PAYMENT_TIMING, WIN_DURATION, easeOut, progress } from './winTiming';

export function createRollPresentation(previous: GameState, next: GameState, geometry: PaymentGeometry | null) {
  const settlement = next.lastSettlement;
  if (!settlement || settlement.postedReturn <= 0) return null;
  return {
    payments: paymentPlan(settlement),
    geometry,
    startingBalance: previous.credits,
    finalBalance: next.credits,
    win: settlement.postedWin,
    duration: settlement.postedWin > 0 ? WIN_DURATION : PAYMENT_TIMING.refundDurationMs,
  };
}

export type RollPresentation = NonNullable<ReturnType<typeof createRollPresentation>>;

export function collectionTiming(presentation: RollPresentation) {
  return presentation.win > 0
    ? { start: PAYMENT_TIMING.collectionStartMs, end: PAYMENT_TIMING.collectionEndMs }
    : { start: 450, end: 1000 };
}

/** Only the presentation is interpolated; the authoritative balance is posted
 * once, before any animation. The last frame is always the finalized balance. */
export function displayedBalance(presentation: RollPresentation, elapsed: number): number {
  const { start, end } = collectionTiming(presentation);
  const fraction = easeOut(progress(elapsed - end, presentation.duration - end));
  return Math.round((presentation.startingBalance
    + (presentation.finalBalance - presentation.startingBalance) * fraction) * 100) / 100;
}
