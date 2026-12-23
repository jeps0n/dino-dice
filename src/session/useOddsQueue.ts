import { useEffect, useRef, useState } from 'react';
import { oddsChoices, type OddsOffer } from '../game/oddsOffers';
import type { GameState } from '../game/state';

/** Resolve only the current offer, or explicitly decline the entire queue. */
export function remainingOddsOffers(queue: OddsOffer[], first?: OddsOffer, declineRemaining = false): OddsOffer[] {
  if (declineRemaining) return [];
  return queue[0] === first ? queue.slice(1) : queue;
}

/** Owns ephemeral convenience prompts; no accounting is stored here. */
export function useOddsQueue(state: GameState, busy: boolean, place: (offer: OddsOffer, multiplier: number) => void) {
  const [offers, setOffers] = useState<OddsOffer[]>([]);
  const handled = useRef<OddsOffer | null>(null);
  const first = busy ? undefined : offers[0];
  const choices = first ? oddsChoices(state, first) : [];
  const usable = choices.some(choice => !choice.error);

  useEffect(() => {
    if (!first || usable) return;
    setOffers(queue => remainingOddsOffers(queue, first));
  }, [first, usable]);

  function finishOdds(multiplier?: number, declineRemaining = false) {
    // Entering the pocket is a NO ODDS decision for the entire queue.
    if (!declineRemaining && (!first || handled.current === first)) return;
    handled.current = first ?? null;
    if (!declineRemaining && first && multiplier !== undefined) place(first, multiplier);
    setOffers(queue => remainingOddsOffers(queue, first, declineRemaining));
  }

  return {
    pending: offers.length > 0,
    offer: usable ? first : undefined,
    choices,
    finishOdds,
    enqueue: setOffers,
  };
}
