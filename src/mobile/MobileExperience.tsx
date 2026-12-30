import { App } from '../App';
import { DinoEgg } from '../components/machine/DinoEgg';
import { MobileExitContext } from './MobileExit';
import { useMobilePlayback } from './useMobilePlayback';
import { useVisibleViewport } from './useVisibleViewport';

export function MobileLaunch({ resume, requesting, onPlay }: {
  resume: boolean;
  requesting: boolean;
  onPlay: () => void;
}) {
  return (
    <section className="mobile-launch" aria-labelledby="mobile-title">
      <DinoEgg />
      <h1 id="mobile-title">Dino Dice</h1>
      <button type="button" className="mobile-play" disabled={requesting} onClick={onPlay}>
        {resume ? 'RESUME DINO DICE' : 'PLAY DINO DICE'}
      </button>
      <p>Landscape gameplay · Virtual tokens only</p>
    </section>
  );
}

export function MobileExperience() {
  const playback = useMobilePlayback();
  const viewport = useVisibleViewport();

  return (
    <MobileExitContext.Provider value={playback.fullscreen ? playback.exit : null}>
      <main className="mobile-experience" ref={viewport}
        onContextMenu={event => event.preventDefault()}
        onDoubleClick={event => event.preventDefault()}>
        <div className="mobile-stable-area" aria-hidden="true" />
        <div className="mobile-safe-area">
          <div className="mobile-cabinet" data-visible={playback.playing} inert={!playback.playing}>
            <App active={playback.playing} embedded />
          </div>
          {!playback.playing && (
            <MobileLaunch resume={playback.hasPlayed} requesting={playback.requesting} onPlay={playback.enter} />
          )}
        </div>
      </main>
    </MobileExitContext.Provider>
  );
}
