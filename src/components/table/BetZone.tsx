import type { ReactNode } from 'react';
import { isDarkSideBet, type BetId } from '../../game/bets';
import type { GameState } from '../../game/state';
import { eligibilityError, placementError, isOpposingWager, wagerMinimumViolation } from '../../game/rules';
import { isLocked } from '../../game/wagerRemoval';
import { WagerLimits } from './WagerLimits';
import { WagerToken } from './WagerToken';
import { wagerLabel } from '../../game/statusMessages';
import { workingStatus } from '../../game/workingState';

export interface BetZoneProps {
  state: GameState;
  onPlace: (id: BetId) => void;
  locked?: boolean;
  showLimits?: boolean;
}
interface Props extends BetZoneProps {
  id: BetId;
  children: ReactNode;
  className?: string;
  label?: string;
}

export function BetZone({ id, state, onPlace, children, className = '', label = wagerLabel(id), locked = false, showLimits = false }: Props) {
  const amount = state.wagers[id] ?? 0;
  const error = eligibilityError(state, id);
  const placement = placementError(state, id);
  const canPlace = !locked && !placement;
  const working = workingStatus(state, id);
  const wagerLocked = isLocked(id, state);
  const minimum = wagerMinimumViolation(state, id);
  const darkSide = isDarkSideBet(id);
  return (
    <button
      type="button"
      className={`bet-zone ${className} ${amount ? 'occupied' : ''} ${darkSide ? 'dark-side' : ''}`}
      aria-label={`${label}${amount ? `, ${amount} tokens wagered` : ''}${amount && working === false ? ', OFF — not working' : ''}${minimum ? `, minimum ${minimum.minimum} tokens required` : ''}${wagerLocked ? ', locked wager' : ''}`}
      title={wagerLocked ? 'This bet cannot be removed until it resolves.' : placement ?? (amount && working === false ? 'Wager not working' : undefined)}
      disabled={locked}
      aria-disabled={!!error || locked || undefined}
      onClick={() => !locked && onPlace(id)}
      data-bet={id}
      data-opposed={isOpposingWager(state, id) || undefined}
      data-label-muted={amount === 0 && !!error}
      data-can-place={canPlace}
      data-working={working === null ? undefined : working}
      data-wager-locked={wagerLocked || undefined}
    >
      <span className="zone-content">
        <span className="zone-label">{children}</span>
      </span>
      {amount > 0 && <WagerToken amount={amount} working={working} locked={wagerLocked} minimum={minimum?.minimum} />}
      {showLimits && <WagerLimits state={state} id={id} />}
    </button>
  );
}
