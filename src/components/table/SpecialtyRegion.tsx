import { EngravedDice } from '../upperDeck/Dice';
import type { DicePair } from '../../game/dice';
import { BetZone, type BetZoneProps } from './BetZone';
import type { BetId, PropositionId } from '../../game/bets';
import { payoutLabel, specialtyPayout } from '../../game/payouts';
import { wagerLabel } from '../../game/statusMessages';

export interface EngravedWager {
  id: BetId;
  total: number;
  faces: DicePair;
}

function Payout({ multiplier }: { multiplier: number }) {
  const label = payoutLabel(multiplier);
  return label ? <span className="payout-label">{label}</span> : null;
}

export function MarkedRegion({ total, faces, id, side, corner, multiplier, ...zone }: BetZoneProps & EngravedWager & {
  side: 'left' | 'right' | 'center';
  multiplier?: number;
  corner?: 'top' | 'bottom';
}) {
  return (
    <BetZone
      {...zone}
      id={id}
      className={`prop-cell engraved-region token-${side}${corner ? ` horn-${corner}-${side}` : ''}`}
      label={wagerLabel(id)}
    >
      <EngravedDice faces={faces} />
      <span className="engraved-total">{total}</span>
      <Payout multiplier={multiplier ?? specialtyPayout(id) ?? 0} />
    </BetZone>
  );
}

export function Strip({ id, name, ...zone }: BetZoneProps & { id: PropositionId; name: string }) {
  return (
    <BetZone {...zone} id={id} className="prop-cell prop-strip" label={name}>
      <span>{name}</span>
      <Payout multiplier={specialtyPayout(id) ?? 0} />
    </BetZone>
  );
}

