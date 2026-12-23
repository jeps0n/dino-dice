import { useCallback, useEffect, useRef, useState } from 'react';
import { leaveFullscreen, lockLandscape, requestFullscreen, unlockOrientation } from './fullscreen';

/** Fullscreen is optional; the same launch/exit flow works in a normal viewport. */
export function useMobilePlayback() {
  const [entered, setEntered] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const active = useRef(false);
  const pending = useRef(false);
  const exiting = useRef(false);
  const nativeFullscreen = useRef(false);
  const attempt = useRef(0);
  const playing = entered;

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
    } else {
      nativeFullscreen.current = fullscreen;
      // Some installed mobile browsers support locking without fullscreen.
      // A rejected request leaves the CSS landscape fallback in control.
      void lockLandscape().then(() => {
        if (!active.current) unlockOrientation();
      });
    }
    pending.current = false;
    setRequesting(exiting.current);
  }

  return { entered, playing, hasPlayed, requesting, enter, exit: returnToLaunch };
}
