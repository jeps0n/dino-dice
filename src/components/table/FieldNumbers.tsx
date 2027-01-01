import { Fragment, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { HOUSE_RULES } from '../../game/gameConfig';
import { fieldArchPosition, fieldInkCenter } from '../../layout/fieldGeometry';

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
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const sampleScale = 2, originX = 24, originY = 80;
    const center = () => {
      if (!context) return;
      const style = getComputedStyle(text);
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      context.fontKerning = 'none';
      const ink = context.measureText(String(number));
      // SVG and canvas must use the same numeric variant. Compensate for any
      // residual advance-width difference between the two shaping contexts.
      const advance = text.getComputedTextLength();
      const bounds = text.getBBox();
      let painted: ReturnType<typeof fieldInkCenter> = null;
      try {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.scale(sampleScale, sampleScale);
        context.fillText(String(number), originX, originY);
        painted = fieldInkCenter(context.getImageData(0, 0, canvas.width, canvas.height).data,
          canvas.width, canvas.height, sampleScale, originX, originY);
      } catch {
        // Restricted canvas readback still has a metric-based fallback.
      }
      const inkX = (painted?.x ?? (ink.actualBoundingBoxRight - ink.actualBoundingBoxLeft) / 2)
        + (advance - ink.width) / 2;
      const inkY = painted?.y ?? (ink.actualBoundingBoxDescent - ink.actualBoundingBoxAscent) / 2;
      const x = 50 - (Number.isFinite(inkX) ? inkX : bounds.x + bounds.width / 2);
      const y = 50 - (Number.isFinite(inkY) ? inkY : bounds.y + bounds.height / 2);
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
