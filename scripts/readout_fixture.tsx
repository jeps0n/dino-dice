import { createRoot } from 'react-dom/client';
import { TokenMeter } from '../src/components/machine/TokenMeter';
import { WinDisplay } from '../src/components/machine/WinDisplay';
import '../src/styles/index.css';
import { messageSamples } from './message_samples';

const values = [0, 999999.99, 12345678901234.56];
const fixture = document.getElementById('fixture')!;

createRoot(fixture).render(
  new URLSearchParams(location.search).has('messages') ? (
    <div className="environment message-fixture" style={{ position: "static", display: 'grid', gridTemplateColumns: 'repeat(3, 340px)', gap: 2 }}>
      {messageSamples().flatMap(text => [180, 260, 340].map(width => (
        <div key={text + width} style={{ width, height: 38 }}>
          <WinDisplay amount={0} sequence={0} rolling={false} feedback={{ text, tone: 'warning' }} />
        </div>
      )))}
    </div>
  ) : <div className="environment">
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
