import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { WinDisplay } from '../../src/components/machine/WinDisplay';
import { TooltipButton } from '../../src/components/machine/TooltipButton';
import { WagerChipFace } from '../../src/components/table/WagerChipFace';

describe('Message typography and supplementary controls', () => {
  it('uses smaller interface caps and italicizes only the puck', () => {
    const html = renderToStaticMarkup(<WinDisplay amount={0} rolling={false} feedback={{ text: 'Come bets require an established point (PUCK ON).', tone: 'warning' }} />);
    expect(html).toContain('<strong class="message-term">established point</strong>');
    expect(html).toContain('<span class="message-interface message-puck">(PUCK ON)</span>');
    const area = renderToStaticMarkup(<WinDisplay amount={0} rolling={false} feedback={{ text: 'Come bets travel from the COME area.', tone: 'warning' }} />);
    expect(area).toContain('<span class="message-interface">COME</span>');
    expect(area).not.toContain('message-puck');
  });

  it('exposes the description through a real linked tooltip without native title', () => {
    const html = renderToStaticMarkup(<TooltipButton tooltip="Odds Suggestions: ON" aria-label="Odds Suggestions">!</TooltipButton>);
    const id = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}" role="tooltip"`);
    expect(html).toContain('data-visible="false"');
    expect(html).not.toContain('title=');
  });

  it('uses the same exact outer radius for the placed and returning stake while preserving profit purple', () => {
    expect(renderToStaticMarkup(<WagerChipFace />)).toContain('r="50%" fill="var(--display-gold)"');
    expect(renderToStaticMarkup(<WagerChipFace scale={.5} />)).toContain('r="50%" fill="var(--display-gold)"');
    expect(renderToStaticMarkup(<WagerChipFace profit />)).toContain('r="50%" fill="var(--purple-detail)"');
  });
});
