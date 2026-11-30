import { useEffect, useState } from 'react';
import { useLogout, useMe } from './auth';
import ConnectionBanner from './ConnectionBanner';
import ItemList from './ItemList';
import LoginForm from './LoginForm';
import RoutinePage from './RoutinePage';
import SignupForm from './SignupForm';
import { pauseTabPlayback } from './TabView';
import TodayPage from './TodayPage';
import UpdateBanner from './UpdateBanner';
import { useTyping } from './useTyping';
import { useView, type View } from './useView';

const SECTIONS: readonly (readonly [View, string])[] = [
  ['today', 'Today'],
  ['routine', 'Routine'],
  ['items', 'Items'],
];

export default function App() {
  const me = useMe();
  const logout = useLogout();
  const [authView, setAuthView] = useState<'login' | 'signup'>('login');
  const [view, setView] = useView();
  const typing = useTyping();
  // The week grid needs room; everything else reads best narrow.
  const wide = me.data && view === 'routine';

  // Today stays mounted while hidden; its tab shouldn't keep playing with the
  // controls out of sight. An effect, so the back button pauses it too.
  useEffect(() => pauseTabPlayback(), [view]);

  return (
    <main
      className={`min-h-dvh bg-zinc-900 px-4 pt-[max(2rem,env(safe-area-inset-top))] text-zinc-100 ${
        // Room for the bottom tab bar on phones.
        me.data ? 'pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-8' : 'pb-8'
      }`}
    >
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

        <UpdateBanner />
        <ConnectionBanner />
        {me.isPending && <p className="mt-8 text-zinc-400">Loading…</p>}
        {me.isError && <p className="mt-8 text-red-400">Could not check your session.</p>}
        {me.data === null &&
          (authView === 'login' ? (
            <LoginForm onSignup={() => setAuthView('signup')} />
          ) : (
            <SignupForm onLogin={() => setAuthView('login')} />
          ))}
        {me.data && (
          <>
            {/* A tab bar along the bottom on phones, inline under the header from
                sm up. Hidden on phones while typing: the keyboard would push it
                up over the field being typed in. */}
            <nav
              aria-label="Sections"
              className={`${typing ? 'hidden sm:flex' : 'flex'} fixed inset-x-0 bottom-0 z-10 border-t border-zinc-800 bg-zinc-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:static sm:mt-6 sm:gap-2 sm:border-0 sm:bg-transparent sm:pb-0 sm:backdrop-blur-none`}
            >
              {SECTIONS.map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setView(key)}
                  aria-current={view === key ? 'page' : undefined}
                  className={`flex-1 py-3 font-medium sm:flex-none sm:rounded-md sm:px-3 sm:py-1 sm:text-sm ${
                    view === key
                      ? 'text-emerald-400 sm:bg-zinc-700 sm:text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100'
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
          </>
        )}
      </div>
    </main>
  );
}
