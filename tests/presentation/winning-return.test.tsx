import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { WinDisplay } from '../../src/components/machine/WinDisplay';

describe('Winning return presentation', () => {
  it('renders positive returns, clears during rolling and remains blank for no win', () => {
    const render = (amount: number, rolling: boolean) => renderToStaticMarkup(<WinDisplay amount={amount} sequence={1} rolling={rolling} />);
    expect(render(2, false)).toContain('Win 2.00');
    expect(render(2, true)).not.toContain('Win 2.00');
    expect(render(0, false)).not.toContain('Win 0.00');
  });
});

