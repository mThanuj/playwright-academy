import { useEffect } from 'react';
import { api } from '../../api/client.ts';

const BEAT_SEC = 30;
const MIN_FINAL_SEC = 5;
const MAX_DELTA_SEC = 60;

/**
 * Counts the seconds the learner actually has the lesson in front of them (tab visible and
 * window focused) and reports them: every 30 s, plus whatever is left when they leave.
 * Failures are ignored on purpose; time tracking must never get in the learner's way.
 */
export function useLessonHeartbeat(lessonId: string) {
  useEffect(() => {
    if (!lessonId) return;
    let active = 0;
    const send = (sec: number) => {
      void api.updateLessonProgress(lessonId, { timeSpentDeltaSec: sec }).catch(() => undefined);
    };
    const tick = setInterval(() => {
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return;
      active += 1;
      if (active >= BEAT_SEC) {
        active -= BEAT_SEC;
        send(BEAT_SEC);
      }
    }, 1000);
    return () => {
      clearInterval(tick);
      if (active >= MIN_FINAL_SEC) send(Math.min(active, MAX_DELTA_SEC));
    };
  }, [lessonId]);
}
