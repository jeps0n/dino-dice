import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../game/state';
import { bonusEffects, emptyBonusEffects } from './bonusEffects';

export function useBonusEffects(state: GameState) {
  const lastState = useRef(state);
  const [effects, setEffects] = useState(emptyBonusEffects);

  useEffect(() => {
    const before = lastState.current;
    lastState.current = state;

    if (before.history !== state.history) {
      setEffects(bonusEffects(before, state));
    }
  }, [state]);

  return effects;
}
