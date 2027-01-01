import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { OddsDialog } from '../../src/components/dialogs/OddsDialog';

const render = (errors: (string | null)[]) => renderToStaticMarkup(
  <OddsDialog offer={{ id: 'pass-odds', point: 6, base: 3 }}
    choices={errors.map((error, index) => ({ error, multiplier: ([1, 2, 3] as const)[index], amount: 3 * (index + 1) }))}
    onFinish={() => {}} />,
);

describe('Odds suggestion presentation', () => {
  it('disables unaffordable multipliers without repeating the visible funding message', () => {
    const markup = render([null, 'Not enough Game Tokens.', 'Not enough Game Tokens.']);
    expect(markup.match(/disabled=""/g)).toHaveLength(2);
    expect(markup.match(/aria-description="Not enough Game Tokens."/g)).toHaveLength(2);
    expect(markup).not.toContain('odds-restrictions');
  });

  it('retains other restrictions when funding and limits both prevent choices', () => {
    const markup = render([null, 'Not enough Game Tokens.', 'Table maximum reached.']);
    expect(markup).toContain('3×: Table maximum reached.');
    expect(markup).not.toContain('2×: Not enough Game Tokens.');
    expect(markup.match(/disabled=""/g)).toHaveLength(2);
  });
});
