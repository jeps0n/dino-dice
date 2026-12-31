import { useCallback, useEffect, useRef, useState } from 'react';
import { initialState, resetTablePreferences, transition, type Action, type Result } from '../game/state';
import { playerFeedback } from '../presentation/playerFeedback';
import { validateRoll } from '../game/rules';
import { rollDice, type DicePair } from '../game/dice';
import { capturePaymentGeometry } from '../presentation/paymentGeometry';
import { createRollPresentation, type RollPresentation } from '../presentation/rollPresentation';
import { newOddsOffers, oddsChoices } from '../game/oddsOffers';
import { useOddsQueue } from './useOddsQueue';
import { WIN_TIMING } from '../presentation/winTiming';

const ROLL_DURATION = 520;

/** One accepted roll commits exactly once; presentation owns no accounting. */
export function useGameSession(oddsSuggestions = true) {
  const [result, setResult] = useState<Result>(() => ({ state: initialState(), message: '' }));
  const { state } = result;
  const [rolling, setRolling] = useState(false);
  const [presentation, setPresentation] = useState<RollPresentation | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const busyRef = useRef(false);
  const rollTimer = useRef<number | null>(null);
  const busy = rolling || presentation !== null;
  const odds = useOddsQueue(state, busy, (offer, multiplier) => {
    if (busyRef.current) return;
    setResult(previous => {
      const choice = oddsChoices(previous.state, offer).find(item => item.multiplier === multiplier);
      if (!choice || choice.error) return previous;
      return transition(previous.state, { type: 'place-odds', id: offer.id, amount: choice.amount });
    });
  });

  useEffect(() => () => {
    if (rollTimer.current !== null) window.clearTimeout(rollTimer.current);
  }, []);

  useEffect(() => {
    if (!presentation) return;
    const start = performance.now();
    const duration = reducedMotion ? WIN_TIMING.holdMs : presentation.duration;
    let frame = 0;
    function tick(now: number) {
      const time = now - start;
      if (time >= duration) {
        setPresentation(null);
        busyRef.current = false;
      } else {
        setElapsed(reducedMotion ? WIN_TIMING.countMs : time);
        frame = requestAnimationFrame(tick);
      }
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [presentation, reducedMotion]);

  const resetPreferences = useCallback(() => {
    setResult(previous => ({ ...previous, state: resetTablePreferences(previous.state) }));
  }, []);

  function dispatch(action: Action) {
    if (busyRef.current || odds.pending) return;
    setResult(previous => transition(previous.state, action));
  }

  function startRoll(consumeOverride?: () => DicePair | null) {
    if (busyRef.current || odds.pending) return;
    const validation = validateRoll(state);
    if (!validation.valid) {
      setResult(previous => ({ ...previous, message: validation.message, tone: undefined }));
      return;
    }
    busyRef.current = true;
    setRolling(true);
    const dice = consumeOverride?.() ?? rollDice();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rollTimer.current = window.setTimeout(() => {
      const next = transition(state, { type: 'roll', dice });
      const ids = next.state.lastSettlement?.entries
        .filter(entry => entry.outcome !== 'lose').map(entry => entry.id) ?? [];
      const geometry = reduced ? null : capturePaymentGeometry(ids);
      const payment = createRollPresentation(state, next.state, geometry);
      setReducedMotion(reduced);
      setElapsed(reduced ? WIN_TIMING.countMs : 0);
      setPresentation(payment);
      setResult(next);
      odds.enqueue(newOddsOffers(state, next.state, oddsSuggestions));
      rollTimer.current = null;
      setRolling(false);
      if (!payment) busyRef.current = false;
    }, reduced ? 0 : ROLL_DURATION);
  }

  return {
    state,
    oddsPending: odds.pending,
    offer: odds.offer,
    choices: odds.choices,
    finishOdds: odds.finishOdds,
    feedback: playerFeedback(result, rolling),
    dispatch,
    resetPreferences,
    rolling,
    busy,
    startRoll,
    presentation,
    elapsed,
    reducedMotion,
  };
}
