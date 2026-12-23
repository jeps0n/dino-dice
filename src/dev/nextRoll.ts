import { diceTotal, isDicePair, type DicePair, type DieFace } from '../game/dice';

export type DiceSelection = readonly [DieFace | null, DieFace | null];

const REGISTRATION_STEP_MS = 200;
const REGISTRATION_STEPS = 4;
const PRE_PULSE_MS = 200;
const PULSE_GROW_MS = 250;
const PULSE_SETTLE_MS = 350;
const HOLD_MS = 400;

export const DEV_ROLL_TIMING = {
  stepMs: REGISTRATION_STEP_MS,
  steps: REGISTRATION_STEPS,
  registerMs: REGISTRATION_STEP_MS * REGISTRATION_STEPS,
  prePulseMs: PRE_PULSE_MS,
  growMs: PULSE_GROW_MS,
  settleMs: PULSE_SETTLE_MS,
  holdMs: HOLD_MS,
  confirmationMs: PRE_PULSE_MS + PULSE_GROW_MS + PULSE_SETTLE_MS + HOLD_MS,
} as const;

export type DevOperation = 'arm' | 'disarm';
export type DevPhase = 'idle' | 'registering' | 'confirmed';

export function confirmationLabel(operation: DevOperation, phase: DevPhase, step = 0): string {
  const verb = operation.toUpperCase();
  if (phase === 'confirmed') return verb + 'ED';
  if (phase === 'registering') return verb + 'ING' + '.'.repeat(step);
  return verb;
}

export function toggleFace(selected: DieFace | null, face: DieFace): DieFace | null {
  return selected === face ? null : face;
}

export function selectedRollValue(selection: DiceSelection): string {
  return isDicePair(selection)
    ? `${selection[0]} + ${selection[1]} = ${diceTotal(selection)}`
    : '-';
}

export function nextRollValue(pair: DicePair | null): string {
  return pair ? String(diceTotal(pair)) : 'RANDOM';
}

export function nextRollHeading(pair: DicePair | null): string {
  return `NEXT ROLL: ${nextRollValue(pair)}`;
}

/** Only complete, deterministic pairs can enter the single-use slot. */
export function createNextRoll() {
  let pair: DicePair | null = null;
  const listeners = new Set<() => void>();

  function arm(next: DicePair | null) {
    if (next !== null && !isDicePair(next)) return;
    pair = next === null ? null : [next[0], next[1]];
    listeners.forEach(listener => listener());
  }

  return {
    arm,
    getSnapshot: () => pair,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    consume(): DicePair | null {
      const next = pair;
      arm(null);
      return next;
    },
  };
}
