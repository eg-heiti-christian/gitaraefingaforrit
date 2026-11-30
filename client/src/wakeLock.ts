import { useEffect } from 'react';

// Every component that wants the screen on shares one lock.
let holders = 0;
let sentinel: WakeLockSentinel | null = null;
let requesting = false;
// The page was hidden or shown while a request was pending, so its answer may
// be out of date (a refusal because the page was hidden): ask again after it.
let askAgain = false;

const wanted = () => holders > 0 && !sentinel && document.visibilityState === 'visible';

async function acquire() {
  if (requesting) {
    askAgain = true;
    return;
  }
  if (!wanted() || !('wakeLock' in navigator)) return;
  requesting = true;
  askAgain = false;
  try {
    const lock = await navigator.wakeLock.request('screen');
    // Nobody wants it any more by the time it arrived.
    if (holders === 0) void lock.release();
    else {
      sentinel = lock;
      lock.addEventListener('release', () => {
        if (sentinel !== lock) return;
        sentinel = null;
        // Hidden: visibilitychange asks again when the page is back. Dropped
        // while visible (e.g. battery saver turned on): ask once more; a
        // refusal then isn't retried.
        void acquire();
      });
    }
  } catch {
    // Refused (battery saver, no permission): the screen may sleep, as before.
  } finally {
    requesting = false;
    if (askAgain) void acquire();
  }
}

function release() {
  const lock = sentinel;
  sentinel = null;
  void lock?.release();
}

document.addEventListener('visibilitychange', () => void acquire());

/** Keeps the screen awake while `active` (a timer running, tab playing). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    holders += 1;
    void acquire();
    return () => {
      holders -= 1;
      if (holders === 0) release();
    };
  }, [active]);
}
