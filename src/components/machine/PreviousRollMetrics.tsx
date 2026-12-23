import { formatTokenAmount } from '../../game/tokens';
import type { RollMetrics } from '../../game/rollMetrics';
import { CenteredReadout } from './CenteredReadout';

export function PreviousRollMetrics({ metrics }: { metrics: RollMetrics }) {
  return (
    <div className="previous-roll-metrics">
      <div className="previous-roll-metric last-bet">
        <span className="control-label">Last Bet</span>
        <strong><CenteredReadout text={formatTokenAmount(metrics.workingBet)} /></strong>
      </div>
      <div className="previous-roll-metric last-win">
        <span className="control-label">Last Win</span>
        <strong><CenteredReadout text={formatTokenAmount(metrics.winningReturn)} /></strong>
      </div>
    </div>
  );
}
