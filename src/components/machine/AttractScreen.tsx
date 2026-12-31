import { DinoEgg } from './DinoEgg';

export function AttractScreen() {
  return (
    <div className="attract-screen" role="status">
      <div className="attract-content">
        <DinoEgg />
        <h2>ADD TOKENS TO PLAY</h2>
        <p>Select My Pocket to get started.</p>
      </div>
    </div>
  );
}
