import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from './api';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** Shown only when something's wrong: offline, or the API isn't answering. */
export default function ConnectionBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine);
  const health = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    refetchOnReconnect: 'always',
    // Checked regularly, so the banner shows when the server goes down after
    // the page loaded, and clears soon after it's back.
    refetchInterval: (query) => (query.state.status === 'error' ? 30_000 : 60_000),
  });

  let message: string | null = null;
  if (!online) message = "You're offline. Changes can't be saved until you reconnect.";
  // Includes a 503 for a database that's down.
  else if (health.isError) message = "Can't reach the server. Changes may not be saved.";

  if (!message) return null;
  return (
    <p role="status" className="mt-4 rounded-lg bg-amber-900/40 px-3 py-2 text-sm text-amber-200">
      {message}
    </p>
  );
}
