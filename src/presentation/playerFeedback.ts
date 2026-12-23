import type { Result } from '../game/state';
import { validateRoll } from '../game/rules';

export type FeedbackTone = 'guidance' | 'warning' | 'win' | 'countdown';

export interface PlayerFeedback {
  text: string;
  tone: FeedbackTone;
}

/** A rejected action is explained first. Otherwise live roll validation takes
 * precedence over informational guidance, which must not hide a blocked roll. */
export function playerFeedback(result: Result, rolling: boolean): PlayerFeedback {
  if (rolling) return { text: '', tone: 'guidance' };
  if (result.message && !result.tone) {
    return { text: result.message, tone: 'warning' };
  }

  const validation = validateRoll(result.state);
  if (validation.committedTotal > 0 && !validation.valid) {
    return { text: validation.message, tone: 'warning' };
  }

  return { text: result.message, tone: result.tone ?? 'guidance' };
}
