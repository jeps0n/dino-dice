import { Fragment, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { HOUSE_RULES } from '../../game/gameConfig';
import { fieldArchPosition } from '../../layout/fieldGeometry';

const NUMBERS = HOUSE_RULES.field.winningTotals;
const POSITION_COUNT = NUMBERS.length * 2 - 1;

function archStyle(index: number): CSSProperties {
  return { '--arch-position': fieldArchPosition(index, POSITION_COUNT) } as CSSProperties;
}

/** SVG glyph bounds center actual ink, rather than the font's baseline box. */
function FieldGlyph({ number }: { number: number }) {
  const glyph = useRef<SVGTextElement>(null);
  useLayoutEffect(() => {
    const text = glyph.current;
    if (!text) return;
    const center = () => {
      const context = document.createElement('canvas').getContext('2d');
      if (!context) return;
      const style = getComputedStyle(text);
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const ink = context.measureText(String(number));
      const x = 50 + (ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2;
      const y = 50 + (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2;
      text.setAttribute('transform', `translate(${x} ${y})`);
    };
    center();
    void document.fonts.ready.then(() => { if (text.isConnected) center(); });
  }, [number]);

  return (
    <svg className="field-glyph" viewBox="0 0 100 100" aria-hidden="true">
      <text ref={glyph} x="0" y="0" transform="translate(50 70)" textAnchor="start">{number}</text>
    </svg>
  );
}

export function FieldNumbers() {
  return (
    <span className="field-numbers">
      {NUMBERS.map((number, index) => (
        <Fragment key={number}>
          {index > 0 && <span className="field-separator" style={archStyle(index * 2 - 1)} aria-hidden="true" />}
          <span className={`field-entry ${number === 2 || number === 12 ? 'premium' : ''}`} style={archStyle(index * 2)}>
            <span className="field-number"><FieldGlyph number={number} /></span>
            {(number === 2 || number === 12) && <small>{number === 2 ? 'DOUBLE' : 'TRIPLE'}</small>}
          </span>
        </Fragment>
      ))}
    </span>
  );
}
