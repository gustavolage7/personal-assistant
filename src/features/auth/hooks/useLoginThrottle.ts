import { useCallback, useEffect, useState } from 'react';

const MAX_FAILURES = 5;
const LOCK_SECONDS = 30;

/**
 * Freio no cliente contra tentativas repetidas (doc 03). O Supabase Auth
 * aplica seu próprio limite no servidor; este apenas evita martelar a API.
 */
export function useLoginThrottle(now: () => number = Date.now) {
  const [failures, setFailures] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (lockedUntil === null) return;
    const tick = () => {
      const left = Math.ceil((lockedUntil - now()) / 1000);
      if (left <= 0) {
        setLockedUntil(null);
        setSecondsLeft(0);
      } else {
        setSecondsLeft(left);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntil, now]);

  const registerFailure = useCallback(() => {
    setFailures((count) => {
      const next = count + 1;
      if (next >= MAX_FAILURES) {
        setLockedUntil(now() + LOCK_SECONDS * 1000);
        return 0;
      }
      return next;
    });
  }, [now]);

  const reset = useCallback(() => setFailures(0), []);

  return { locked: lockedUntil !== null, secondsLeft, failures, registerFailure, reset };
}
