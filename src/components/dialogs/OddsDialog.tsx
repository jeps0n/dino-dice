import { useEffect, useRef } from 'react';
import { useModalVisibility } from './useModalVisibility';
import { HOUSE_RULES } from '../../game/gameConfig';
import { oddsChoices, type OddsOffer } from '../../game/oddsOffers';
import { wagerLabel } from '../../game/statusMessages';

interface Props {
  offer: OddsOffer;
  active?: boolean;
  choices: ReturnType<typeof oddsChoices>;
  onFinish: (multiplier?: number) => void;
}

export function OddsDialog({ offer, choices, onFinish, active = true }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;
  const settled = useRef(false);
  const currentOffer = useRef<OddsOffer | null>(null);
  const remaining = useRef<number>(HOUSE_RULES.oddsPrompt.timeoutMs);
  useModalVisibility(ref, active, offer, false);

  function complete(multiplier?: number) {
    if (settled.current) return;
    settled.current = true;
    finish.current(multiplier);
  }
  useEffect(() => {
    if (currentOffer.current !== offer) {
      currentOffer.current = offer;
      remaining.current = HOUSE_RULES.oddsPrompt.timeoutMs;
      settled.current = false;
    }
    if (!active) return;
    const start = performance.now();
    const timer = window.setTimeout(() => complete(), remaining.current);
    // Unlike a native modal, this scoped dialog needs its own Escape handling.
    function cancel(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      complete();
    }
    window.addEventListener('keydown', cancel);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', cancel);
      remaining.current = Math.max(0, remaining.current - (performance.now() - start));
    };
  }, [offer, active]);

  const name = wagerLabel(offer.id).replace(/ Odds$/, '');
  const restrictions = choices.filter(choice => choice.error && choice.error !== 'Not enough Game Tokens.');
  return (
    <dialog ref={ref} className="odds-dialog" aria-labelledby="odds-title"
      onCancel={event => { event.preventDefault(); complete(); }}>
      <h2 id="odds-title">{name} Odds</h2>
      <div className="odds-options">
        {choices.map(choice => (
          <div className="odds-option" key={choice.multiplier}>
            <button type="button" className="odds-choice" disabled={!!choice.error}
              aria-description={choice.error ?? undefined}
              aria-label={`${choice.multiplier} times odds, ${choice.amount} tokens`}
              onClick={() => complete(choice.multiplier)}>
              {choice.multiplier}×
            </button>
            <span>{choice.amount}</span>
          </div>
        ))}
        <div className="odds-option">
          <button type="button" className="odds-choice no-odds" onClick={() => complete()}>
            <span>NO</span><span>ODDS</span>
          </button>
          <span aria-hidden="true">&nbsp;</span>
        </div>
      </div>
      {restrictions.length > 0 && (
        <div className="odds-restrictions">
          {Array.from(new Set(restrictions.flatMap(choice => choice.error ? [choice.error] : []))).map(error => (
            <p key={error}>{restrictions.filter(choice => choice.error === error).map(choice => `${choice.multiplier}×`).join(', ')}: {error}</p>
          ))}
        </div>
      )}
    </dialog>
  );
}
