import { cabinetBounds } from '../layout/cabinetCoordinates';
import { createPortal } from 'react-dom';
import { payoutDiscLabel } from './payoutLabels';
import { WagerChipFace } from '../components/table/WagerChipFace';
import { CenteredReadout } from '../components/machine/CenteredReadout';
import { interpolatePosition, type Position } from './paymentGeometry';
import { collectionTiming, type RollPresentation } from './rollPresentation';
import { PAYMENT_TIMING, easeOut, progress } from './winTiming';

interface Props {
  presentation: RollPresentation;
  elapsed: number;
}

export function PayoutTokens({ presentation, elapsed }: Props) {
  const { geometry, payments } = presentation;
  if (!geometry) return null;
  const { start, end } = collectionTiming(presentation);
  if (elapsed >= end) return null;
  const arrival = easeOut(progress(elapsed, PAYMENT_TIMING.arrivalMs));
  const collecting = easeOut(progress(elapsed - start, end - start));
  const shell = document.querySelector<HTMLElement>('.app-shell');
  const frame = shell ? cabinetBounds(shell) : geometry.frame;
  const scale = frame.width / geometry.frame.width;
  const artScale = shell?.offsetWidth ? frame.width / shell.offsetWidth : 1;

  function chip(key: string, amount: number, position: Position, stake: boolean) {
    if (amount <= 0) return null;
    const label = payoutDiscLabel(amount);
    const size = geometry!.diameter * scale;
    return <span key={key} className={`payment-chip${stake ? ' payment-stake' : ''}`} style={{
      left: frame.left + (position.x - geometry!.frame.left) * scale,
      top: frame.top + (position.y - geometry!.frame.top) * frame.height / geometry!.frame.height,
      width: size,
      height: size,
      fontSize: size * .48,
    }}>
      <WagerChipFace scale={artScale} profit={!stake} />
      <CenteredReadout text={label} />
    </span>;
  }

  return createPortal(
    <div className="payment-layer" aria-hidden="true">
      {payments.map(payment => {
        const anchor = geometry.anchors[payment.id];
        if (!anchor) return null;
        const profit = interpolatePosition(geometry.source, anchor.profit, arrival);
        return [
          chip(`${payment.id}-profit`, payment.profit, interpolatePosition(profit, geometry.meter, collecting), false),
          chip(`${payment.id}-stake`, payment.stake, interpolatePosition(anchor.stake, geometry.meter, collecting), true),
        ];
      })}
    </div>, shell?.closest('.mobile-experience') ?? document.body,
  );
}
