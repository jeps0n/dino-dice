import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { fitViewport, mobileExitSide, MOBILE_EXIT } from './viewport';

function currentViewport() {
  return typeof window === 'undefined' ? fitViewport(1440, 900) :
    fitViewport(document.documentElement.clientWidth, document.documentElement.clientHeight);
}

/** Frame is sized once per viewport change, independent of game state. The
 * dialogs are siblings of the transformed stage, so their top layer is independent. */
export function ViewportFrame({ children, overlays, embedded = false }: { children: ReactNode; overlays: ReactNode; embedded?: boolean }) {
  const [fit, setFit] = useState(currentViewport);
  const [mobileLayout, setMobileLayout] = useState({ pocketScale: fit.modalScale, exitSide: 'left' as 'left' | 'right' });
  const environment = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = environment.current;
    const safeArea = embedded ? element?.closest<HTMLElement>('.mobile-safe-area') : null;
    const resize = () => {
      if (!embedded || !element) {
        setFit(currentViewport());
        return;
      }
      const next = fitViewport(element.clientWidth, element.clientHeight);
      setFit(next);
      const pocketFit = safeArea ? fitViewport(safeArea.clientWidth, safeArea.clientHeight) : next;
      setMobileLayout({
        pocketScale: pocketFit.modalScale,
        exitSide: mobileExitSide(element.clientWidth, next.renderedWidth),
      });
    };
    const observer = embedded && element ? new ResizeObserver(resize) : null;
    if (observer && element) observer.observe(element);
    if (observer && safeArea) observer.observe(safeArea);
    resize();
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      observer?.disconnect();
    };
  }, [embedded]);
  const style = {
    '--frame-width': `${fit.logicalWidth}px`,
    '--frame-height': `${fit.logicalHeight}px`,
    '--fit-width': `${fit.renderedWidth}px`,
    '--fit-height': `${fit.renderedHeight}px`,
    '--fit-scale': fit.scale,
    '--unit-x': `${fit.logicalWidth / 100}px`,
    '--unit-y': `${fit.logicalHeight / 100}px`,
    '--dialog-scale': fit.modalScale,
    ...(embedded ? {
      '--pocket-scale': mobileLayout.pocketScale,
      '--exit-width': `${MOBILE_EXIT.width}px`,
      '--exit-gap': `${MOBILE_EXIT.gap}px`,
    } : {}),
  } as CSSProperties;
  return <div className="environment" data-exit-side={embedded ? mobileLayout.exitSide : undefined} ref={environment} style={style} onDragStart={event => event.preventDefault()}>
    <div className="viewport-frame"><div className="app-shell">{children}</div></div>
    {overlays}
  </div>;
}
