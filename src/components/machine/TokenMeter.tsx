import { formatTokenAmount } from '../../game/tokens';
import { CenteredReadout } from './CenteredReadout';

interface Props {
  label: string;
  amount: number;
  className?: string;
}

/** Fixed-width meter; larger values use smaller type without moving neighbors. */
export function TokenMeter({ label, amount, className = '' }: Props) {
  const value = formatTokenAmount(amount);
  return <div className={`balance ${className}`}>
    <span className="control-label">{label}</span>
    <strong className="recessed-display" aria-live="polite"><CenteredReadout text={value} /></strong>
  </div>;
}
