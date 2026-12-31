import { useState } from 'react';
import type { RollAnnouncement } from '../../game/history';
import { diceTotal, rollDice, type DicePair, type DieFace } from '../../game/dice';

const PIPS: Record<DieFace, readonly number[]> = {
  1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};

// Stable, individually carved silhouettes and weather marks, not repeated decoration.
const CARVINGS = [
  {
    edge: 'M17 5 L42 7 L63 4 L93 8 L103 19 L101 43 L106 64 L101 93 L90 103 L62 101 L39 105 L13 99 L5 84 L8 60 L4 34 L9 16 Z',
    scratches: 'M9 48 L15 51 L18 62 M58 101 L60 94 L57 89 M83 10 L88 17',
    pips: [
      'M-11 -5 L-6 -11 L3 -10 L10 -5 L9 5 L4 11 L-7 9 L-12 2Z',
      'M-10 -7 L0 -12 L9 -7 L12 2 L5 10 L-5 11 L-11 4Z',
      'M-11 -4 L-4 -10 L6 -12 L11 -3 L8 8 L-2 11 L-10 6Z',
    ],
  },
  {
    edge: 'M15 7 L39 4 L65 8 L89 5 L101 15 L105 39 L101 62 L104 88 L94 102 L70 105 L46 101 L20 104 L7 94 L5 68 L9 44 L5 22 Z',
    scratches: 'M46 8 L43 17 L46 23 M102 77 L94 75 M10 91 L18 86 L22 86 M76 102 L79 96',
    pips: [
      'M-10 -7 L0 -11 L8 -8 L12 1 L6 10 L-4 9 L-11 3Z',
      'M-12 -2 L-7 -10 L3 -9 L10 -6 L11 5 L1 12 L-8 7Z',
      'M-9 -8 L1 -12 L10 -5 L9 6 L3 10 L-9 8 L-12 0Z',
    ],
  },
] as const;

function BoneDie({ face, variant }: { face: DieFace; variant: 0 | 1 }) {
  const carving = CARVINGS[variant];
  return (
    <svg className={`bone-die bone-die-${variant}`} viewBox="0 0 110 110" aria-hidden="true">
      <path d={carving.edge} fill="var(--dice-face)" stroke="#A89A80" strokeWidth="2.5" strokeLinejoin="round" />
      <path d={carving.scratches} fill="none" stroke="#C5B79D" strokeWidth="1.8" strokeLinecap="round" />
      {PIPS[face].map(pip => (
        <path
          key={pip}
          d={carving.pips[pip % 3]}
          fill="var(--dice-pip)"
          transform={`translate(${27 + (pip % 3) * 28} ${27 + Math.floor(pip / 3) * 28}) rotate(${pip * (variant ? 37 : 23) + variant * 13})`}
        />
      ))}
    </svg>
  );
}

/** The engravings on the table are deliberately different from physical bone dice. */
export function EngravedDice({ faces }: { faces: DicePair }) {
  return (
    <span className="engraved-pair" aria-hidden="true">
      {faces.map((face, index) => (
        <svg key={index} className="engraved-die" viewBox="0 0 28 28">
          <rect
            x="1.5"
            y="1.5"
            width="25"
            height="25"
            rx="3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          {PIPS[face].map(pip => (
            <circle
              key={pip}
              cx={7 + (pip % 3) * 7}
              cy={7 + Math.floor(pip / 3) * 7}
              r="2.1"
              fill="currentColor"
            />
          ))}
        </svg>
      ))}
    </span>
  );
}

export function Dice({ dice, rolling, announcement }: { dice: DicePair | null; rolling: boolean; announcement: RollAnnouncement }) {
  // Starting faces are a visual resting pose, not a previous roll.
  const [restingFaces] = useState(() => rollDice());
  const faces = dice ?? restingFaces;
  return (
    <section className={`dice-tray ${rolling ? 'rolling' : ''}`} aria-label="Dice">
      <div className="roll-announcement" data-outcome={rolling ? undefined : announcement?.toLowerCase()} aria-live="polite">{rolling ? '' : announcement}</div>
      <div className="dice-pair" aria-label={dice && !rolling ? `Rolled ${dice[0]} and ${dice[1]}` : 'Two bone dice'} data-faces={faces.join(',')}>
        <BoneDie face={faces[0]} variant={0} />
        <BoneDie face={faces[1]} variant={1} />
      </div>
      <div className="roll-result" aria-live="polite" aria-label="Roll total">
        <strong>{rolling || dice === null ? '' : diceTotal(dice)}</strong>
      </div>
    </section>
  );
}
