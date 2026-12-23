import { App } from '../App';
import { DinoEgg } from '../components/machine/DinoEgg';
import { MobileExit, MobileExitContext } from './MobileExit';
import { useMobilePlayback } from './useMobilePlayback';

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

  return (
    <MobileExitContext.Provider value={playback.exit}>
      <main className="mobile-experience">
        <div className="mobile-safe-area">
          <div className="mobile-cabinet" data-visible={playback.playing} inert={!playback.playing}>
            <App active={playback.playing} embedded />
          </div>
          {!playback.entered && (
            <MobileLaunch resume={playback.hasPlayed} requesting={playback.requesting} onPlay={playback.enter} />
          )}
          {playback.entered && !playback.playing && (
            <section className="mobile-launch" aria-labelledby="rotate-title">
              <DinoEgg />
              <h1 id="rotate-title">Rotate to play</h1>
              <p>Turn your device to landscape.</p>
            </section>
          )}
          {playback.entered && <MobileExit />}
        </div>
      </main>
    </MobileExitContext.Provider>
  );
}
