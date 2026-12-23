import { EngravedDice } from '../upperDeck/Dice';

export function BarIndicator() {
  return <span className="bar-indicator" aria-label="Bar twelve"><span>BAR</span><EngravedDice faces={[6, 6]} /></span>;
}
