import type { CSSProperties } from 'react';

const point = (angle: number) => {
  const radians = angle * Math.PI / 180;
  return [50 + 50 * Math.sin(radians), 50 - 50 * Math.cos(radians)].join(' ');
};

const wagerMarks = Array.from({ length: 4 }, (_, quarter) => [
  { start: -20, width: 16, fill: 'var(--display-gold)' },
  { start: 4, width: 16, fill: 'var(--purple-detail)' },
  { start: 29, width: 32, fill: 'var(--dice-pip)' },
].map(({ start, width, fill }) => {
  const angle = start + quarter * 90;
  return {
    path: `M 50 50 L ${point(angle)} A 50 50 0 0 1 ${point(angle + width)} Z`,
    fill,
  };
})).flat();

const profitMarks = Array.from({ length: 12 }, (_, index) => ({
  path: `M 50 50 L ${point(index * 30 - 8)} A 50 50 0 0 1 ${point(index * 30 + 8)} Z`,
  fill: 'var(--purple-detail)',
}));

/** A solid perimeter encloses the clipped sectors and a concentric gold center. */
export function WagerChipFace({ scale = 1, profit = false }: { scale?: number; profit?: boolean }) {
  const style = scale === 1 ? undefined : { '--token-art-scale': scale } as CSSProperties;
  const marks = profit ? profitMarks : wagerMarks;
  const gold = profit ? 'var(--display-gold)' : 'var(--wager-token-gold)';
  return (
    <svg className={profit ? "wager-chip-face profit-chip-face" : "wager-chip-face"} aria-hidden="true" focusable="false" style={style}>
      <circle className="wager-chip-perimeter" cx="50%" cy="50%" r="50%" fill={profit ? "var(--purple-detail)" : "var(--display-gold)"} />
      <g className="wager-chip-marks">
        <svg viewBox="0 0 100 100" width="100%" height="100%">
          <circle cx="50" cy="50" r="50" fill={gold} />
          {marks.map(({ path, fill }) => <path key={path} d={path} fill={fill} />)}
        </svg>
      </g>
      <circle className="wager-chip-center" cx="50%" cy="50%" fill={gold} />
    </svg>
  );
}
