import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { isDicePair, type DicePair, type DieFace } from '../game/dice';
import { EngravedDice } from '../components/upperDeck/Dice';
import { CloseButton } from '../components/dialogs/CloseButton';
import { useModalVisibility } from '../components/dialogs/useModalVisibility';
import { MobileExit } from '../mobile/MobileExit';
import { DEV_ROLL_TIMING, confirmationLabel, type DevPhase, type DevOperation, nextRollHeading, nextRollValue, selectedRollValue, toggleFace, type DiceSelection } from './nextRoll';
import './dev.css';

interface Props {
  armed: DicePair | null;
  active?: boolean;
  onClose: () => void;
  onCommit: (pair: DicePair | null) => void;
  onBusyChange?: (busy: boolean) => void;
}

const FACES = [1, 2, 3, 4, 5, 6] as const;

interface FacePickerProps {
  die: number;
  selected: DieFace | null;
  onSelect: (face: DieFace) => void;
  disabled: boolean;
}

function FacePicker({ die, selected, onSelect, disabled }: FacePickerProps) {
  return (
    <fieldset disabled={disabled}>
      <legend>Die {die}</legend>
      <div className="dev-faces">
        {FACES.map(face => (
          <button
            key={face}
            aria-label={`Die ${die}: ${face}`}
            aria-pressed={selected === face}
            onClick={() => onSelect(face)}
          >
            <span className="dev-face"><EngravedDice faces={[face, face]} /></span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ActionLabel({ operation, phase, step }: {
  operation: DevOperation;
  phase: DevPhase;
  step: number;
}) {
  if (phase !== 'registering') return confirmationLabel(operation, phase);
  return <span>{confirmationLabel(operation, phase, 0)}<span className="dev-dots">{'.'.repeat(step)}</span></span>;
}

export default function DevDialog({ armed, active = true, onClose, onCommit, onBusyChange }: Props) {
  const pendingPair = useRef<DicePair | null>(null);
  const committing = useRef(false);
  const [operation, setOperation] = useState<DevOperation>('arm');
  const [phase, setPhase] = useState<DevPhase>('idle');
  const [step, setStep] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const [first, setFirst] = useState<DieFace | null>(armed?.[0] ?? null);
  const [second, setSecond] = useState<DieFace | null>(armed?.[1] ?? null);

  useModalVisibility(dialog, active);
  useEffect(() => () => onBusyChange?.(false), []);

  // Start each beat after React renders it, so a delayed commit cannot
  // shorten the visible confirmation.
  useEffect(() => {
    if (phase === 'registering') {
      const timer = window.setTimeout(() => {
        if (step + 1 < DEV_ROLL_TIMING.steps) {
          setStep(step + 1);
        } else {
          onCommit(pendingPair.current);
          setPhase('confirmed');
        }
      }, DEV_ROLL_TIMING.stepMs);
      return () => window.clearTimeout(timer);
    }

    if (phase === 'confirmed') {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        const timer = window.setTimeout(onClose, DEV_ROLL_TIMING.confirmationMs);
        return () => window.clearTimeout(timer);
      }

      // Start the final hold when the paint animation actually finishes.
      // Under a slow frame, a fixed timer could close before the pulse settles.
      const panel = dialog.current?.querySelector('.dev-next-roll');
      let holdTimer: number | undefined;
      const fallback = window.setTimeout(onClose, DEV_ROLL_TIMING.confirmationMs + 2000);

      function finish(event: Event) {
        if (!(event instanceof AnimationEvent) || event.animationName !== 'dev-panel-confirm') return;
        window.clearTimeout(fallback);
        holdTimer = window.setTimeout(onClose, DEV_ROLL_TIMING.holdMs);
      }

      panel?.addEventListener('animationend', finish);
      return () => {
        panel?.removeEventListener('animationend', finish);
        window.clearTimeout(fallback);
        window.clearTimeout(holdTimer);
      };
    }
  }, [phase, step, onCommit, onClose]);

  const selected: DiceSelection = [first, second];
  const canArm = isDicePair(selected);
  const busy = phase !== 'idle';

  function confirm(pair: DicePair | null) {
    if (committing.current) return;
    committing.current = true;
    pendingPair.current = pair;
    onBusyChange?.(true);
    setOperation(pair ? 'arm' : 'disarm');
    setStep(0);
    setPhase('registering');
  }

  function armSelection() {
    if (isDicePair(selected)) confirm(selected);
  }

  function close() {
    if (!committing.current) onClose();
  }

  return (
    <dialog
      ref={dialog}
      className="dev-dialog"
      style={{
        '--pulse-delay': `${DEV_ROLL_TIMING.prePulseMs}ms`,
        '--pulse-grow': `${DEV_ROLL_TIMING.growMs}ms`,
        '--pulse-settle': `${DEV_ROLL_TIMING.settleMs}ms`,
      } as CSSProperties}
      aria-labelledby="dev-title"
      onCancel={event => { event.preventDefault(); close(); }}
      onKeyDown={event => { if (busy) event.stopPropagation(); }}
    >
      <MobileExit inDialog />
      <header>
        <CloseButton label="Close developer controls" onClose={close} disabled={busy} />
      </header>
      <h2 id="dev-title" className={`dev-next-roll${armed ? ' committed' : ''}${phase === 'confirmed' ? ' dev-panel-pulse' : ''}`} aria-label={nextRollHeading(armed)}>
        <span>NEXT ROLL</span>
        <strong className={phase === 'confirmed' ? 'dev-value-pulse' : undefined}>{nextRollValue(armed)}</strong>
      </h2>
      <FacePicker die={1} selected={first} disabled={busy} onSelect={face => setFirst(value => toggleFace(value, face))} />
      <FacePicker die={2} selected={second} disabled={busy} onSelect={face => setSecond(value => toggleFace(value, face))} />
      <div className="dev-total">
        Selected roll
        <strong>{selectedRollValue(selected)}</strong>
      </div>
      <div className="dev-actions">
        <button
          className={`dev-action dev-arm purple-hover ${operation === 'arm' ? phase : ''}`}
          disabled={!canArm || busy}
          onClick={armSelection}
        >
          <ActionLabel operation="arm" phase={operation === 'arm' ? phase : 'idle'} step={step} />
        </button>
        <div className="dev-disarm-slot">
          {(armed || (busy && operation === 'disarm')) && (
            <button
              className={`dev-action dev-disarm ${operation === 'disarm' ? phase : ''}`}
              disabled={busy}
              onClick={() => confirm(null)}
            >
              <ActionLabel operation="disarm" phase={operation === 'disarm' ? phase : 'idle'} step={step} />
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
