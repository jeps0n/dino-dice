export interface PuckPosition {
  x: number;
  y: number;
  radius: number;
  on: boolean;
}

export interface PuckDestination extends PuckPosition {
  left: number;
  right: number;
}

export interface PuckPose extends PuckPosition {
  rotation: number;
  phase: 'rest' | 'lift' | 'move' | 'flip' | 'settle';
}

const TIMING = {
  lift: 90,
  travel: 300,
  flip: 130,
  settle: 110,
  liftHeight: 6,
};

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => n * n * (3 - 2 * n);

export function restingPuck(target: PuckPosition): PuckPose {
  return { ...target, rotation: 0, phase: 'rest' };
}

export function planPuckMotion(from: PuckPosition, to: PuckDestination) {
  const delta = to.x - from.x;
  const crossing = delta > 0 ? to.left - from.radius : to.right + from.radius;
  const crossingFraction = delta === 0 ? 0 : clamp((crossing - from.x) / delta);
  // Travel is linear so the flip begins at the measured leading-edge crossing.
  const flipStart = TIMING.lift + TIMING.travel * crossingFraction;
  const travelEnd = TIMING.lift + TIMING.travel;
  const settleStart = Math.max(travelEnd, flipStart + TIMING.flip);
  const duration = settleStart + TIMING.settle;

  function sample(elapsed: number): PuckPose {
    if (elapsed >= duration) return restingPuck(to);
    const travel = clamp((elapsed - TIMING.lift) / TIMING.travel);
    const lift = ease(clamp(elapsed / TIMING.lift));
    const settle = ease(clamp((elapsed - settleStart) / TIMING.settle));
    const flip = from.on === to.on ? 0 : clamp((elapsed - flipStart) / TIMING.flip);
    const rotation = flip < .5 ? flip * 180 : (flip - 1) * 180;
    return {
      x: from.x + delta * travel,
      y: from.y + (to.y - from.y) * travel - TIMING.liftHeight * lift * (1 - settle),
      radius: to.radius,
      on: flip < .5 ? from.on : to.on,
      rotation: Math.abs(rotation) < .01 ? 0 : rotation,
      phase: elapsed < TIMING.lift ? 'lift'
        : elapsed >= settleStart ? 'settle'
        : flip > 0 && flip < 1 ? 'flip' : 'move',
    };
  }

  return { sample, duration, flipStart };
}
