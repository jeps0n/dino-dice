import { WagerChipFace } from './WagerChipFace';

interface Props {
  amount: number;
  working: boolean | null;
  locked: boolean;
  minimum?: number;
}

function LockBadge() {
  return (
    <span className="token-lock">
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M4 5.25V3.75a2 2 0 0 1 4 0V5.25"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <rect x="2.5" y="5.25" width="7" height="5.5" rx="1" fill="currentColor" />
      </svg>
    </span>
  );
}

export function WagerToken({ amount, working, locked, minimum }: Props) {
  return (
    <span
      className={`wager-token ${working === false ? 'not-working' : ''}${minimum ? ' below-minimum' : ''}`}
      aria-hidden="true"
      data-digits={String(amount).length}
    >
      <WagerChipFace />
      {working === false && <span className="token-badge token-off">OFF</span>}
      <span className="token-value">{amount}</span>
      {minimum && <span className="token-badge token-minimum">MIN {minimum}</span>}
      {locked && <LockBadge />}
    </span>
  );
}
