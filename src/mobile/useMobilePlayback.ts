import { useCallback, useEffect, useRef, useState } from 'react';
import { leaveFullscreen, lockLandscape, requestFullscreen, supportsFullscreen, unlockOrientation } from './fullscreen';

/** Only a successful native fullscreen request enables the immersive exit. */
export function useMobilePlayback() {
  const [supported, setSupported] = useState(supportsFullscreen);
  const [fullscreen, setFullscreen] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const pending = useRef(false);
  const playing = !supported || fullscreen;

  const exit = useCallback(() => {
    void leaveFullscreen();
  }, []);

  useEffect(() => {
    function fullscreenChanged() {
      const entered = document.fullscreenElement === document.documentElement;
      setFullscreen(entered);
      if (!entered) unlockOrientation();
    }
    document.addEventListener('fullscreenchange', fullscreenChanged);
    return () => document.removeEventListener('fullscreenchange', fullscreenChanged);
  }, []);

  async function enter() {
    if (!supported || pending.current || fullscreen) return;
    pending.current = true;
    setRequesting(true);
    const entered = await requestFullscreen();
    pending.current = false;
    setRequesting(false);
    setHasPlayed(true);

    if (!entered || document.fullscreenElement !== document.documentElement) {
      // Unsupported and denied browsers go directly to the normal cabinet.
      setSupported(false);
      return;
    }
    setFullscreen(true);
    await lockLandscape();
    if (document.fullscreenElement !== document.documentElement) unlockOrientation();
  }

  return { playing, fullscreen, hasPlayed, requesting, enter, exit };
}
