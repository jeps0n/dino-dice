import { createRoot } from 'react-dom/client';
import { TokenMeter } from '../src/components/machine/TokenMeter';
import { WinDisplay } from '../src/components/machine/WinDisplay';
import '../src/styles/index.css';

const values = [0, 999999.99, 12345678901234.56];
const fixture = document.getElementById('fixture')!;

createRoot(fixture).render(
  <div className="environment">
    <div style={{ display: 'grid', gap: 16 }}>
      {values.map((amount, index) => (
        <div key={amount} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <TokenMeter label="Game Tokens" amount={amount} className="game-tokens" />
          <TokenMeter label="Total Wager" amount={amount} className="total-wager" />
          <div style={{ width: 340 }}>
            <WinDisplay amount={amount} sequence={index} rolling={false} />
          </div>
        </div>
      ))}
    </div>
  </div>,
);
