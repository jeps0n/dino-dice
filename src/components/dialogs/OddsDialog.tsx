import { useEffect, useRef } from 'react';
import { useModalVisibility } from './useModalVisibility';
import { MobileExit } from '../../mobile/MobileExit';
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
  useModalVisibility(ref, active, offer);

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
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - start));
    };
  }, [offer, active]);

  const dark = offer.id.startsWith('dont-');
  const name = wagerLabel(offer.id).replace(/ Odds$/, '');
  return (
    <dialog ref={ref} className="odds-dialog" aria-labelledby="odds-title"
      onCancel={event => { event.preventDefault(); complete(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) complete();
      }}>
      <MobileExit inDialog />
      <h2 id="odds-title">{dark ? 'Lay' : 'Take'} odds on {name}?</h2>
      <div className="odds-options">
        {choices.map(choice => (
          <div className="odds-option" key={choice.multiplier}>
            <button type="button" className="odds-choice" disabled={!!choice.error}
              title={choice.error ?? undefined}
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
    </dialog>
  );
}
