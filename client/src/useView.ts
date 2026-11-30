import { useCallback, useSyncExternalStore } from 'react';

export const VIEWS = ['today', 'routine', 'items'] as const;
export type View = (typeof VIEWS)[number];

function readView(): View {
  const hash = window.location.hash.slice(1);
  return (VIEWS as readonly string[]).includes(hash) ? (hash as View) : 'today';
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/**
 * The open section, kept in the URL hash (#today, #routine, #items) so a
 * reload stays on it and the back button returns to the previous one.
 */
export function useView(): [View, (view: View) => void] {
  const view = useSyncExternalStore(subscribe, readView);
  const setView = useCallback((next: View) => {
    if (next !== readView()) window.location.hash = next;
  }, []);
  return [view, setView];
}
