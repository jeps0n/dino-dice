import { useLayoutEffect, useRef } from 'react';

/** Keep the actual ink centered in a fixed display and shrink only when needed. */
export function CenteredReadout({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const label = ref.current;
    const display = label?.parentElement;
    if (!label || !display) return;

    const canvas = document.createElement('canvas').getContext('2d');
    if (!canvas) return;

    function fit() {
      if (!label || !display || !canvas) return;
      const style = getComputedStyle(display);
      const available = display.clientWidth - 2 * parseFloat(style.paddingLeft);
      const baseSize = parseFloat(style.fontSize);
      const measure = (size: number) => {
        canvas.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
        return canvas.measureText(text);
      };

      const normal = measure(baseSize);
      const size = Math.min(baseSize, baseSize * available / Math.max(1, normal.width));
      const ink = measure(size);
      const x = (ink.width + ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2;
      // Center the visible glyph ink rather than the font’s baseline box.
      const y = (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent
        - ink.fontBoundingBoxAscent + ink.fontBoundingBoxDescent) / 2;

      const opticalOffset = parseFloat(style.getPropertyValue('--readout-optical-offset')) || 0;

      label.style.fontSize = `${size}px`;
      label.style.transform = `translate(${x}px, ${y + opticalOffset}px)`;
    }

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(display);
    void document.fonts.ready.then(() => { if (label.isConnected) fit(); });
    return () => observer.disconnect();
  }, [text]);

  return <span ref={ref} className="readout-ink">{text}</span>;
}
