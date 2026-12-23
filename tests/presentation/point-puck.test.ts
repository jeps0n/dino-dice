import { describe, expect, it } from 'vitest';
import { planPuckMotion, restingPuck } from '../../src/presentation/pointPuckMotion';

describe('Point puck movement', () => {
  it.each([
    { start: 700, end: 200, left: 145, right: 255, on: true },
    { start: 200, end: 700, left: 640, right: 760, on: false },
  ])('starts the flip at the actual destination boundary ($start to $end)', ({ start, end, left, right, on }) => {
    const from = { x: start, y: -12, radius: 25, on: !on };
    const to = { x: end, y: -12, radius: 25, left, right, on };
    const motion = planPuckMotion(from, to);
    const before = motion.sample(motion.flipStart - .01);
    const crossing = motion.sample(motion.flipStart);
    const after = motion.sample(motion.flipStart + 1);
    expect(before.rotation).toBe(0);
    expect(crossing.x + (start < end ? 25 : -25)).toBeCloseTo(start < end ? left : right);
    expect(after.rotation).not.toBe(0);
    expect(after.on).toBe(!on);
    expect(motion.sample(motion.flipStart + 70).on).toBe(on);
    expect(motion.sample(40).y).toBeLessThan(from.y);
    expect(motion.sample(motion.duration)).toEqual(restingPuck(to));
  });

  it('does not flip if the face is unchanged', () => {
    const from = { x: 500, y: -12, radius: 25, on: true };
    const to = { x: 300, y: -12, radius: 25, left: 250, right: 350, on: true };
    const motion = planPuckMotion(from, to);
    for (let t = 0; t < motion.duration; t += 10) {
      expect(motion.sample(t).rotation).toBe(0);
      expect(motion.sample(t).on).toBe(true);
    }
  });
});
