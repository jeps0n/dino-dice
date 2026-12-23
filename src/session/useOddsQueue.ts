import { useEffect, useRef, useState } from 'react';
import { oddsChoices, type OddsOffer } from '../game/oddsOffers';
import type { GameState } from '../game/state';

/** Owns ephemeral convenience prompts; no accounting is stored here. */
export function useOddsQueue(state: GameState, busy: boolean, place: (offer: OddsOffer, multiplier: number) => void) {
  const [offers, setOffers] = useState<OddsOffer[]>([]);
  const handled = useRef<OddsOffer | null>(null);
  const first = busy ? undefined : offers[0];
  const choices = first ? oddsChoices(state, first) : [];
  const usable = choices.some(choice => !choice.error);

  useEffect(() => {
    if (!first || usable) return;
    setOffers(queue => queue[0] === first ? queue.slice(1) : queue);
  }, [first, usable]);

  function finishOdds(multiplier?: number) {
    if (!first || handled.current === first) return;
    handled.current = first;
    if (multiplier !== undefined) place(first, multiplier);
    setOffers(queue => queue[0] === first ? queue.slice(1) : queue);
  }

  return {
    pending: offers.length > 0,
    offer: usable ? first : undefined,
    choices,
    finishOdds,
    enqueue: setOffers,
  };
}
