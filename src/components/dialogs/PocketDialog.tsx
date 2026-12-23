import { formatTokenAmount } from '../../game/tokens';
import { CloseButton } from './CloseButton';
import { useModalVisibility } from './useModalVisibility';
import { MobileExit } from '../../mobile/MobileExit';
import { useEffect, useRef, useState } from 'react';
import { hasLockedWagers } from '../../game/wagerRemoval';
import { HOUSE_RULES } from '../../game/gameConfig';
import { pocketableTotal, stagedTotal, validateStagedTokens } from '../../game/pocket';
import type { GameState } from '../../game/state';

interface Props {
  state: GameState;
  open: boolean;
  active?: boolean;
  onInsert: (amounts: readonly number[]) => void;
  onPocket: () => void;
  onClose: () => void;
}

export function PocketDialog({ state, open, active = true, onInsert, onPocket, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [staged, setStaged] = useState<number[]>([]);
  const total = stagedTotal(staged);
  useModalVisibility(ref, open && active);
  useEffect(() => {
    if (!open) setStaged([]);
  }, [open]);

  function close() {
    setStaged([]);
    onClose();
  }

  function stage(amount: number) {
    setStaged(current => {
      const next = [...current, amount];
      return validateStagedTokens(next, state.pocket) ? current : next;
    });
  }

  function commit() {
    if (validateStagedTokens(staged, state.pocket)) return;
    onInsert(staged);
    setStaged([]);
  }

  function pocketAll() {
    if (!pocketableTotal(state)) return;
    onPocket();
    setStaged([]);
  }

  return (
    <dialog ref={ref} className="pocket-dialog" onCancel={event => { event.preventDefault(); close(); }} aria-labelledby="pocket-title">
      <MobileExit inDialog />
      <div className="dialog-heading">
        <h2 id="pocket-title">My Pocket</h2>
        <div className="pocket-header-actions">
          {state.credits > 0 && (
            <button
              type="button"
              className="primary-button gameplay-action play-now"
              disabled={total > 0}
              onClick={close}
            >
              PLAY NOW
            </button>
          )}
          <CloseButton label="Close pocket" onClose={close} />
        </div>
      </div>
      <div className="pocket-balances">
        <div><span>Pocket Tokens</span><strong>{formatTokenAmount(state.pocket)}</strong></div>
        <div><span>Game Tokens</span><strong>{formatTokenAmount(state.credits)}</strong></div>
      </div>
      <h3>Select Tokens</h3>
      <div className="insert-grid">
        {HOUSE_RULES.insertDenominations.map(amount =>
          <button
            key={amount}
            className="insert-button"
            disabled={total + amount > state.pocket}
            onClick={() => stage(amount)}
            aria-label={`Stage ${amount} tokens`}
          >{amount}</button>)}
      </div>
      <div className="staging-row">
        <div><span>Tokens to insert</span><strong aria-live="polite">{total}</strong></div>
        <button className="utility-button staging-clear" disabled={!total} onClick={() => setStaged([])}>Clear</button>
      </div>
      <button
        className="primary-button add-tokens"
        disabled={!!validateStagedTokens(staged, state.pocket)}
        onClick={commit}
      >Add Tokens</button>
      <button className="pocket-link" disabled={!pocketableTotal(state)} onClick={pocketAll}>Pocket All Game Tokens</button>
      {hasLockedWagers(state) && <p className="pocket-note">Locked wagers remain on the table.</p>}
    </dialog>
  );
}
