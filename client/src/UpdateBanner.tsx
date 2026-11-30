import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { flushPracticeTime } from './practiceTime';

// How long Reload waits for the new version to take over before giving up.
const RELOAD_TIMEOUT_MS = 10_000;
// An installed app left open never navigates (views are hash changes), so the
// browser wouldn't look for a new version by itself.
const UPDATE_CHECK_MS = 60 * 60 * 1000;

// How long a reload waits for running timers' time to be saved.
const FLUSH_TIMEOUT_MS = 3_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let watching = false;

/** Looks for a new version hourly and whenever the app comes back into view. */
function watchForUpdates(registration: ServiceWorkerRegistration) {
  if (watching) return;
  watching = true;
  // Offline or the server down: try again next time.
  const check = () => void registration.update().catch(() => {});
  setInterval(check, UPDATE_CHECK_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
}

/** Drops font/soundfont caches left by earlier alphaTab versions (see vite.config.ts). */
async function deleteOldAlphaTabCaches() {
  if (!('caches' in window)) return;
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith('alphatab-assets-') && name !== __ALPHATAB_CACHE__)
      .map((name) => caches.delete(name)),
  );
}

/** Offers a deployed new version; it takes over only when the user reloads. */
export default function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // Once the new version takes over, every open window of the app reloads,
    // not only the one where Reload was pressed: each saves its own running
    // timers first, but a stalled save mustn't keep the old page running
    // under the new version.
    onNeedReload: () =>
      void Promise.race([flushPracticeTime(), wait(FLUSH_TIMEOUT_MS)]).then(() =>
        window.location.reload(),
      ),
    onRegisteredSW: (_url, registration) => {
      if (registration) watchForUpdates(registration);
      void deleteOldAlphaTabCaches().catch(() => {});
    },
  });
  const [updating, setUpdating] = useState(false);

  // No reload came (the new version was already activated elsewhere, or it
  // failed): let the user try again.
  useEffect(() => {
    if (!updating) return;
    const timeout = setTimeout(() => setUpdating(false), RELOAD_TIMEOUT_MS);
    return () => clearTimeout(timeout);
  }, [updating]);

  if (!needRefresh) return null;
  return (
    <div
      role="status"
      className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-emerald-900/40 px-3 py-2 text-sm text-emerald-100"
    >
      <span>A new version is available.</span>
      <button
        disabled={updating}
        onClick={() => {
          setUpdating(true);
          void updateServiceWorker();
        }}
        className="shrink-0 font-medium text-emerald-300 hover:underline disabled:opacity-50"
      >
        {updating ? 'Reloading…' : 'Reload'}
      </button>
    </div>
  );
}
