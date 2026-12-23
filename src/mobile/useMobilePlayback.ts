import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { leaveFullscreen, lockLandscape, requestFullscreen, unlockOrientation } from './fullscreen';

const LANDSCAPE = '(orientation: landscape)';

function landscapeSnapshot(): boolean {
  return window.matchMedia(LANDSCAPE).matches;
}

function subscribeLandscape(listener: () => void) {
  const media = window.matchMedia(LANDSCAPE);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

/** Fullscreen is optional; the same launch/exit flow works in a normal viewport. */
export function useMobilePlayback() {
  const landscape = useSyncExternalStore(subscribeLandscape, landscapeSnapshot, () => false);
  const [entered, setEntered] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const active = useRef(false);
  const pending = useRef(false);
  const exiting = useRef(false);
  const nativeFullscreen = useRef(false);
  const attempt = useRef(0);
  const playing = entered && landscape;

  useEffect(() => {
    if (playing) setHasPlayed(true);
  }, [playing]);

  const returnToLaunch = useCallback(() => {
    active.current = false;
    nativeFullscreen.current = false;
    attempt.current++;
    setEntered(false);
    exiting.current = true;
    setRequesting(true);
    void leaveFullscreen().finally(() => {
      exiting.current = false;
      setRequesting(pending.current);
    });
  }, []);

  useEffect(() => {
    function fullscreenChanged() {
      if (document.fullscreenElement === document.documentElement) {
        if (active.current) nativeFullscreen.current = true;
        else void leaveFullscreen();
      } else if (nativeFullscreen.current) {
        returnToLaunch();
      }
    }
    document.addEventListener('fullscreenchange', fullscreenChanged);
    return () => {
      document.removeEventListener('fullscreenchange', fullscreenChanged);
      active.current = false;
      attempt.current++;
      void leaveFullscreen();
    };
  }, [returnToLaunch]);

  async function enter() {
    if (active.current || pending.current || exiting.current) return;
    active.current = true;
    pending.current = true;
    const generation = ++attempt.current;
    setEntered(true);
    setRequesting(true);

    const fullscreen = await requestFullscreen();
    if (attempt.current !== generation) {
      if (fullscreen) await leaveFullscreen();
    } else if (fullscreen) {
      nativeFullscreen.current = true;
      // Locking is best-effort and must not delay a launch or exit.
      void lockLandscape().then(() => {
        if (!active.current || document.fullscreenElement !== document.documentElement) unlockOrientation();
      });
    }
    pending.current = false;
    setRequesting(exiting.current);
  }

  return { entered, playing, hasPlayed, requesting, enter, exit: returnToLaunch };
}
