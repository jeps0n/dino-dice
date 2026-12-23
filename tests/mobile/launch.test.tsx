import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MobileLaunch } from '../../src/mobile/MobileExperience';
import { MobileExit, MobileExitContext } from '../../src/mobile/MobileExit';
import { PocketDialog } from '../../src/components/dialogs/PocketDialog';
import { initialState } from '../../src/game/state';
import { DinoEgg } from '../../src/components/machine/DinoEgg';

describe('Mobile launch presentation', () => {
  const onPlay = () => {};

  it('reuses the precise cabinet egg and starts with PLAY DINO DICE', () => {
    const markup = renderToStaticMarkup(<MobileLaunch resume={false} requesting={false} onPlay={onPlay} />);
    expect(markup).toContain(renderToStaticMarkup(<DinoEgg />));
    expect(markup).toContain('PLAY DINO DICE');
    expect(markup).not.toContain('RESUME DINO DICE');
  });

  it('offers resume for an existing session', () => {
    expect(renderToStaticMarkup(<MobileLaunch resume requesting={false} onPlay={onPlay} />)).toContain('RESUME DINO DICE');
  });

  it('prevents duplicate entry while a fullscreen transition is pending', () => {
    expect(renderToStaticMarkup(<MobileLaunch resume={false} requesting onPlay={onPlay} />)).toContain('disabled=""');
  });

  it('adds no desktop dialog exit markup', () => {
    expect(renderToStaticMarkup(<MobileExit inDialog />)).toBe('');
  });

  it('renders the developer dialog exit control when explicitly requested', () => {
    const markup = renderToStaticMarkup(
      <MobileExitContext.Provider value={() => {}}><MobileExit inDialog /></MobileExitContext.Provider>,
    );
    expect(markup).toContain('aria-label="Exit game view"');
    expect(markup).toContain('mobile-exit-dialog');
  });

  it('renders only the pocket close action inside a mobile pocket dialog', () => {
    const markup = renderToStaticMarkup(
      <MobileExitContext.Provider value={() => {}}>
        <PocketDialog state={initialState()} open active onInsert={() => {}} onPocket={() => {}} onClose={() => {}} />
      </MobileExitContext.Provider>,
    );
    expect(markup).toContain('aria-label="Close pocket"');
    expect(markup).not.toContain('Exit game view');
    expect(markup).not.toContain('mobile-exit');
  });
});
