import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { fitViewport, fitMobileViewport, landscapeDimensions, type LandscapeDimensions } from './viewport';

function currentViewport() {
  return typeof window === 'undefined' ? fitViewport(1440, 900) :
    fitViewport(document.documentElement.clientWidth, document.documentElement.clientHeight);
}

/** Frame is sized once per viewport change, independent of game state. The
 * dialogs are siblings of the transformed stage, so their top layer is independent. */
export function ViewportFrame({ children, overlays, embedded = false }: { children: ReactNode; overlays: ReactNode; embedded?: boolean }) {
  const [fit, setFit] = useState(currentViewport);
  const [mobileLayout, setMobileLayout] = useState({ pocketScale: fit.modalScale, exitHeight: 32, exitWidth: 24, exitGap: 4 });
  const nativeViewport = useRef<LandscapeDimensions | undefined>(undefined);
  const environment = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = environment.current;
    const safeArea = embedded ? element?.closest<HTMLElement>('.mobile-safe-area') : null;
    const resize = () => {
      if (!embedded || !element) {
        setFit(currentViewport());
        return;
      }
      // Read the physical safe area, not the rotating element. During an
      // orientation change the element can briefly retain its prior dimensions.
      const available = landscapeDimensions(
        safeArea?.clientWidth ?? element.clientWidth,
        safeArea?.clientHeight ?? element.clientHeight,
      );
      const portrait = window.matchMedia('(orientation: portrait)').matches;
      if (!portrait) nativeViewport.current = available;
      const next = fitMobileViewport(available.width, available.height, nativeViewport.current);
      setFit(next);
      const pocketFit = safeArea ? fitViewport(safeArea.clientWidth, safeArea.clientHeight) : next;
      setMobileLayout({
        pocketScale: pocketFit.modalScale,
        exitHeight: next.exitHeight,
        exitWidth: next.exitWidth,
        exitGap: next.exitGap,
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
      '--exit-width': `${mobileLayout.exitWidth}px`,
      '--exit-gap': `${mobileLayout.exitGap}px`,
      '--exit-height': `${mobileLayout.exitHeight}px`,
    } : {}),
  } as CSSProperties;
  return <div className="environment" ref={environment} style={style} onDragStart={event => event.preventDefault()}>
    <div className="viewport-frame"><div className="app-shell">{children}</div></div>
    {overlays}
  </div>;
}
