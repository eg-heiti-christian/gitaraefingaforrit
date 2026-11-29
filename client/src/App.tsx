import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from './api';
import { useLogout, useMe } from './auth';
import ItemList from './ItemList';
import LoginForm from './LoginForm';
import RoutinePage from './RoutinePage';
import SignupForm from './SignupForm';
import { pauseTabPlayback } from './TabView';
import TodayPage from './TodayPage';

export default function App() {
  const me = useMe();
  const logout = useLogout();
  const [authView, setAuthView] = useState<'login' | 'signup'>('login');
  const [view, setView] = useState<'today' | 'routine' | 'items'>('today');
  // The week grid needs room; everything else reads best narrow.
  const wide = me.data && view === 'routine';

  return (
    <main className="min-h-dvh bg-zinc-900 px-4 py-8 text-zinc-100">
      <div className={`mx-auto ${wide ? 'max-w-7xl' : 'max-w-md'}`}>
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Practice Tracker</h1>
            <p className="mt-1 text-zinc-400">Weekly guitar routine</p>
          </div>
          {me.data && (
            <div className="text-right text-sm">
              <p className="text-zinc-400" title={me.data.email}>
                {me.data.name}
              </p>
              <button
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
                className="mt-1 text-emerald-400 hover:underline disabled:opacity-50"
              >
                Log out
              </button>
            </div>
          )}
        </header>

        {me.isPending && <p className="mt-8 text-zinc-400">Loading…</p>}
        {me.isError && <p className="mt-8 text-red-400">Could not reach the API.</p>}
        {me.data === null &&
          (authView === 'login' ? (
            <LoginForm onSignup={() => setAuthView('signup')} />
          ) : (
            <SignupForm onLogin={() => setAuthView('login')} />
          ))}
        {me.data && (
          <>
            <nav className="mt-6 flex gap-2" aria-label="Sections">
              {(
                [
                  ['today', 'Today'],
                  ['routine', 'Routine'],
                  ['items', 'Items'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => {
                    // Today stays mounted while hidden; its tab shouldn't keep
                    // playing with the controls out of sight.
                    if (key !== view) pauseTabPlayback();
                    setView(key);
                  }}
                  aria-current={view === key ? 'page' : undefined}
                  className={`rounded-md px-3 py-1 text-sm font-medium ${
                    view === key ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
            {/* Hidden rather than unmounted, so practice timers keep running
                (and chime) while another view is open. */}
            <div hidden={view !== 'today'}>
              <TodayPage userId={me.data.id} />
            </div>
            {view === 'routine' && <RoutinePage userId={me.data.id} />}
            {view === 'items' && <ItemList userId={me.data.id} />}
            <SystemStatus />
          </>
        )}
      </div>
    </main>
  );
}

function SystemStatus() {
  const health = useQuery({ queryKey: ['health'], queryFn: fetchHealth });

  return (
    <section className="mt-8 rounded-xl bg-zinc-800 p-4 lg:max-w-md">
      <h2 className="text-sm font-semibold tracking-wide text-zinc-400 uppercase">System status</h2>
      {health.isPending && <p className="mt-2">Checking…</p>}
      {health.isError && (
        <p className="mt-2 text-red-400">API unreachable: {health.error.message}</p>
      )}
      {health.data && (
        <ul className="mt-2 space-y-1">
          <li>
            API: <span className="text-emerald-400">{health.data.status}</span>
          </li>
          <li>
            Database: <span className="text-emerald-400">{health.data.database}</span>
          </li>
        </ul>
      )}
    </section>
  );
}
