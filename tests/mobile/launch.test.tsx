import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MobileLaunch } from '../../src/mobile/MobileExperience';
import { MobileExit, MobileExitContext } from '../../src/mobile/MobileExit';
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

  it('renders an accessible mobile exit inside native dialogs', () => {
    const markup = renderToStaticMarkup(
      <MobileExitContext.Provider value={() => {}}><MobileExit inDialog /></MobileExitContext.Provider>,
    );
    expect(markup).toContain('aria-label="Exit game view"');
    expect(markup).toContain('mobile-exit-dialog');
  });
});
