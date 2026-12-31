import { TooltipButton } from './TooltipButton';

interface Props {
  kind: 'wager-limit' | 'odds-suggestions';
  enabled: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

export function PreferenceToggle({ kind, enabled, disabled, onToggle }: Props) {
  const limits = kind === 'wager-limit';
  const label = limits ? 'Wager Limits' : 'Odds Suggestions';
  const tooltip = `${label}: ${enabled ? 'ON' : 'OFF'}`;
  return (
    <TooltipButton tooltip={tooltip} type="button" className={`preference-toggle ${kind}-toggle`}
      aria-label={limits ? 'Show wager limits' : 'Odds Suggestions'}
      aria-pressed={enabled}
      disabled={disabled} onClick={onToggle}>{limits ? '?' : '!'}</TooltipButton>
  );
}
