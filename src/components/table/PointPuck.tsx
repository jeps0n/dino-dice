import { cabinetBounds } from '../../layout/cabinetCoordinates';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Point } from '../../game/gameConfig';
import { planPuckMotion, restingPuck, type PuckDestination, type PuckPose } from '../../presentation/pointPuckMotion';

function measureDestination(board: HTMLElement, point: Point | null): PuckDestination | null {
  const anchor = board.querySelector<HTMLElement>(`[data-puck-anchor="${point ?? 'off'}"]`);
  if (!anchor?.parentElement) return null;
  const boardRect = cabinetBounds(board);
  const anchorRect = cabinetBounds(anchor);
  const section = cabinetBounds(anchor.parentElement);
  const scale = boardRect.width / parseFloat(getComputedStyle(board).width);
  const x = (value: number) => (value - boardRect.left) / scale;

  return {
    x: x(anchorRect.left + anchorRect.width / 2),
    y: (anchorRect.top + anchorRect.height / 2 - boardRect.top) / scale,
    radius: anchorRect.width / scale / 2,
    left: x(section.left),
    right: x(section.right),
    on: point !== null,
  };
}

/** Invisible reference anchors retain the original column-relative puck geometry. */
export function PointPuck({ point }: { point: Point | null }) {
  const layer = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState<PuckPose | null>(null);
  const current = useRef<PuckPose | null>(null);
  const previousPoint = useRef<Point | null>(point);

  useLayoutEffect(() => {
    const element = layer.current?.parentElement;
    if (!element) return;
    const target = measureDestination(element, point);
    if (!target) return;

    let frame = 0;
    const update = (next: PuckPose) => {
      current.current = next;
      setPose(next);
    };
    const changed = previousPoint.current !== point;
    previousPoint.current = point;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!changed || !current.current || reduced) {
      update(restingPuck(target));
    } else {
      const motion = planPuckMotion(current.current, target);
      const start = performance.now();
      const tick = (now: number) => {
        const elapsed = now - start;
        update(motion.sample(elapsed));
        if (elapsed < motion.duration) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }

    // A viewport change reanchors the puck rather than moving it toward stale pixels.
    let measured = target;
    const observer = new ResizeObserver(() => {
      const resized = measureDestination(element, point);
      if (!resized || (Math.abs(resized.x - measured.x) < .01 &&
          Math.abs(resized.y - measured.y) < .01 &&
          Math.abs(resized.radius - measured.radius) < .01)) return;
      measured = resized;
      cancelAnimationFrame(frame);
      update(restingPuck(resized));
    });
    observer.observe(element);
    for (const column of element.querySelectorAll('.collection-frame')) observer.observe(column);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [point]);

  return (
    <div className="point-puck-layer" ref={layer}>
      {pose && (
        <span
          className={`puck ${pose.on ? 'on' : 'off'}`}
          aria-label={pose.on ? 'Point on' : 'Come-out: point off'}
          data-phase={pose.phase}
          style={{
            left: pose.x,
            top: pose.y,
            transform: `translate(-50%, -50%) rotateY(${pose.rotation}deg)`,
          }}
        >
          {pose.on ? 'ON' : 'OFF'}
        </span>
      )}
    </div>
  );
}
