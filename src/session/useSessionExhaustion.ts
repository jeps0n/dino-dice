import { useEffect, useState } from 'react';

export const SESSION_TIMING = { graceMs: 30_000, warningMs: 10_000 } as const;

export function sessionCountdown(remainingMs: number): string {
  const seconds = Math.ceil(remainingMs / 1000);
  return remainingMs > 0 && remainingMs <= SESSION_TIMING.warningMs
    ? `Table session closes in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`
    : '';
}

/** First entry is immediate; an established session gets time to review its
 * final result. Only an inactive playing surface or unfinished roll pauses the countdown. */
export function useSessionExhaustion(exhausted: boolean, busy: boolean, inactive: boolean) {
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
    if (!started || !exhausted || busy || inactive || expired) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = now - previous;
      previous = now;
      setRemaining(value => Math.max(0, value - delta));
    }, 100);
    return () => window.clearInterval(timer);
  }, [started, exhausted, busy, inactive, expired]);

  return {
    closed: started && exhausted && !busy && expired,
    attract: exhausted && !busy && (!started || remaining <= 0),
    countdown: started && exhausted && !busy && !inactive ? sessionCountdown(remaining) : '',
  };
}
