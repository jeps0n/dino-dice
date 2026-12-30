import type { BetId } from '../../game/bets';
import type { GameState } from '../../game/state';
import { maximumWager, minimumWager } from '../../game/wagerLimits';
import { maximumPotentialReturn } from '../../game/maximumProfit';

function limitText(amount: number) {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

export function WagerLimits({ state, id }: { state: GameState; id: BetId }) {
  const minimum = minimumWager(id);
  const maximum = maximumWager(state, id);
  const win = maximum ? limitText(maximumPotentialReturn(state, id)) : '—';
  return (
    <span className="wager-limits" role="group"
      aria-label={`Minimum ${minimum}, maximum ${maximum || 'unavailable'}, maximum win ${win}`}>
      <span className="limit-minimum">{minimum}</span>
      <span className="limit-maximum">{maximum || '—'}</span>
      <span className="limit-return">{win}</span>
    </span>
  );
}
