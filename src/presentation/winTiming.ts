export const WIN_TIMING = {
  growMs: 400,
  countMs: 2500,
  holdMs: 1500,
  shrinkMs: 400,
  maximumScale: 2.2,
} as const;

export const WIN_DURATION = WIN_TIMING.countMs + WIN_TIMING.holdMs + WIN_TIMING.shrinkMs;

export const PAYMENT_TIMING = {
  arrivalMs: 700,
  collectionStartMs: 2600,
  collectionEndMs: 3350,
  refundDurationMs: 1400,
} as const;

export function progress(elapsed: number, duration: number): number {
  return Math.max(0, Math.min(1, elapsed / duration));
}

export function easeOut(value: number): number {
  return 1 - (1 - value) ** 2;
}

export function animatedWinningAmount(amount: number, elapsed: number): number {
  return amount * easeOut(progress(elapsed, WIN_TIMING.countMs));
}

export function winningScale(elapsed: number): number {
  const growing = progress(elapsed, WIN_TIMING.growMs);
  // Ease toward the fixed resting bounds before the final frame.
  const shrinking = easeOut(progress(elapsed - WIN_TIMING.countMs - WIN_TIMING.holdMs, WIN_TIMING.shrinkMs));
  return 1 + (WIN_TIMING.maximumScale - 1) * Math.min(growing, 1 - shrinking);
}
