import { useLayoutEffect, useRef } from 'react';

/** Keep the actual ink centered in a fixed display and shrink only when needed. */
export function CenteredReadout({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const label = ref.current;
    const display = label?.parentElement;
    if (!label || !display) return;

    const canvas = document.createElement('canvas').getContext('2d');
    if (!canvas) return;

    function fit() {
      if (!label || !display || !canvas) return;
      const displayStyle = getComputedStyle(display);
      const available = Math.max(1, display.clientWidth - parseFloat(displayStyle.paddingLeft)
        - parseFloat(displayStyle.paddingRight) - 1);
      label.style.removeProperty('font-size');
      const style = getComputedStyle(label);
      const baseSize = parseFloat(style.fontSize);
      const measure = (size: number) => {
        canvas.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
        return canvas.measureText(text);
      };

      const normal = measure(baseSize);
      const size = Math.min(baseSize, baseSize * available / Math.max(1, normal.width, normal.actualBoundingBoxLeft + normal.actualBoundingBoxRight));
      const ink = measure(size);
      const x = (ink.width + ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2;
      // Center the visible glyph ink rather than the font’s baseline box.
      const verticalInkOffset = (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent
        - ink.fontBoundingBoxAscent + ink.fontBoundingBoxDescent) / 2;
      const y = Number.isFinite(verticalInkOffset) ? verticalInkOffset : 0;

      const opticalOffset = parseFloat(displayStyle.getPropertyValue('--readout-optical-offset')) || 0;

      label.style.fontSize = `${size}px`;
      label.style.transform = `translate(${x}px, ${y + opticalOffset}px)`;
    }

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(display);
    // The logical cabinet can change its font units even when a readout's
    // own intrinsic box does not resize.
    const shell = display.closest('.app-shell');
    if (shell) observer.observe(shell);
    void document.fonts.ready.then(() => { if (label.isConnected) fit(); });
    return () => observer.disconnect();
  }, [text, className]);

  return <span ref={ref} className={`readout-ink${className ? ` ${className}` : ''}`}>{text}</span>;
}
