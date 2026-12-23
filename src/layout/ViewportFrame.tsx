import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { fitViewport, fitMobileViewport, MOBILE_EXIT } from './viewport';

function currentViewport() {
  return typeof window === 'undefined' ? fitViewport(1440, 900) :
    fitViewport(document.documentElement.clientWidth, document.documentElement.clientHeight);
}

/** Frame is sized once per viewport change, independent of game state. The
 * dialogs are siblings of the transformed stage, so their top layer is independent. */
export function ViewportFrame({ children, overlays, embedded = false }: { children: ReactNode; overlays: ReactNode; embedded?: boolean }) {
  const [fit, setFit] = useState(currentViewport);
  const [pocketScale, setPocketScale] = useState(fit.modalScale);
  const environment = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = environment.current;
    const safeArea = embedded ? element?.closest<HTMLElement>('.mobile-safe-area') : null;
    const resize = () => {
      if (!embedded || !element) {
        setFit(currentViewport());
        return;
      }
      // Measure the physical safe area, independent of the cabinet transform.
      const width = safeArea?.clientWidth ?? element.clientWidth;
      const height = safeArea?.clientHeight ?? element.clientHeight;
      setFit(fitMobileViewport(width, height));
      setPocketScale(fitViewport(width, height).modalScale);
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
      '--pocket-scale': pocketScale,
      '--exit-width': `${MOBILE_EXIT.width}px`,
      '--exit-gap': `${MOBILE_EXIT.gap}px`,
      '--exit-height': `${MOBILE_EXIT.height}px`,
      '--exit-icon': `${MOBILE_EXIT.icon}px`,
    } : {}),
  } as CSSProperties;
  return <div className="environment" ref={environment} style={style} onDragStart={event => event.preventDefault()}>
    <div className="viewport-frame"><div className="app-shell">{children}</div></div>
    {overlays}
  </div>;
}
