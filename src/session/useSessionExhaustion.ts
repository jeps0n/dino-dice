import { useEffect, useState } from 'react';

export const SESSION_TIMING = { graceMs: 30_000, warningMs: 10_000 } as const;

export function sessionCountdown(remainingMs: number): string {
  const seconds = Math.ceil(remainingMs / 1000);
  return remainingMs > 0 && remainingMs <= SESSION_TIMING.warningMs
    ? `Table session will close in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`
    : '';
}

/** First entry is immediate; an established session gets time to review its
 * final result. Opening the pocket pauses the countdown, not the game state. */
export function useSessionExhaustion(exhausted: boolean, busy: boolean, pocketOpen: boolean) {
  const [started, setStarted] = useState(false);
  const [remaining, setRemaining] = useState<number>(SESSION_TIMING.graceMs);
  useEffect(() => {
    if (!exhausted) {
      setStarted(true);
      setRemaining(SESSION_TIMING.graceMs);
    }
  }, [exhausted]);

  const expired = remaining <= 0;
  useEffect(() => {
    if (!started || !exhausted || busy || pocketOpen || expired) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = now - previous;
      previous = now;
      setRemaining(value => Math.max(0, value - delta));
    }, 100);
    return () => window.clearInterval(timer);
  }, [started, exhausted, busy, pocketOpen, expired]);

  return {
    attract: exhausted && !busy && (!started || remaining <= 0),
    countdown: started && exhausted && !busy && !pocketOpen ? sessionCountdown(remaining) : '',
  };
}
