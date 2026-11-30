import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_PRACTICE_SECONDS_PER_ADD, type ItemResponse } from '@practice/shared';
import { ApiError } from './api';
import { playChime, unlockChime } from './chime';
import {
  formatClock,
  formatPracticeTime,
  registerPracticeTimeFlush,
  useAddPracticeTime,
} from './practiceTime';
import { useWakeLock } from './wakeLock';

/** A run of the timer: when it started and how far it had already got. */
type Run = { startedAt: number; baseMs: number };

// While running, practised time is sent at least this often, so a crash loses
// at most this much.
const SAVE_EVERY_MS = 60_000;
// Background tabs may tick only once a minute, so a gap must be well over that
// before a stopwatch treats it as time away (sleep, a locked phone, a frozen tab).
const MAX_GAP_MS = 3 * 60_000;

type PracticeTimerProps = {
  userId: string;
  date: string;
  item: ItemResponse;
  /** Seconds already saved for the item today. */
  savedSeconds: number;
  /** False once another item's timer starts; this one then pauses. */
  active: boolean;
  onStart: () => void;
};

/**
 * Counts down the item's planned minutes, or up when it has none, and adds the
 * time practised to the item's day on the server. Times come from the clock,
 * not from counting ticks, so they stay right while the tab is in the background.
 *
 * A browser can't tell a locked phone (still practising) from a sleeping laptop
 * (not), as both just stop the page. A countdown keeps counting through such a
 * gap, since it can't go past the planned minutes. A stopwatch could count a
 * whole night, so after a long gap it pauses where the gap began and asks
 * whether the time away was practice.
 */
export default function PracticeTimer({
  userId,
  date,
  item,
  savedSeconds,
  active,
  onStart,
}: PracticeTimerProps) {
  const plannedMs = item.practiceMinutes === null ? null : item.practiceMinutes * 60_000;
  const add = useAddPracticeTime(userId);
  const [run, setRun] = useState<Run | null>(null);
  // Hands are on the guitar, not the phone.
  useWakeLock(run !== null);
  const [pausedMs, setPausedMs] = useState(0);
  const [timeUp, setTimeUp] = useState(false);
  // A stopwatch's time away, waiting for the user to keep or discard it.
  const [awayMs, setAwayMs] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Time not sent yet: leftover milliseconds from earlier sends, plus the time
  // since `since` while running.
  const unsaved = useRef<{ ms: number; since: number | null }>({ ms: 0, since: null });
  // When the countdown of the current run ends (Infinity for a stopwatch);
  // nothing past it is counted.
  const endsAt = useRef(Infinity);
  // When the ticker last ran, for spotting a stopwatch's time away.
  const lastTick = useRef(0);
  // The date practice is saved under. It moves to a new day only after the
  // time from before midnight has been saved (see the date effect below).
  const savingDate = useRef(date);
  // The newest values, for sends from timers and from unmounting.
  const latest = useRef({ itemId: item.id, mutateAsync: add.mutateAsync });
  latest.current = { itemId: item.id, mutateAsync: add.mutateAsync };

  /**
   * Sends the whole seconds practised up to `at`; the rest waits for the next
   * send. Settles once the server has answered; failures show through `add`.
   */
  const save = useCallback(async (at: number, keepalive = false) => {
    const pending = unsaved.current;
    if (pending.since !== null) {
      let until = Math.min(at, endsAt.current);
      // A stopwatch back from time away counts only up to the last tick; the
      // ticker then pauses it and asks about the rest.
      if (endsAt.current === Infinity && at - lastTick.current > MAX_GAP_MS)
        until = lastTick.current;
      pending.ms += Math.max(0, until - pending.since);
      pending.since = Math.max(pending.since, until);
    }
    let seconds = Math.floor(pending.ms / 1000);
    pending.ms -= seconds * 1000;
    const { itemId, mutateAsync } = latest.current;
    const sends: Promise<unknown>[] = [];
    // In pieces the server accepts, for a long time away that was kept.
    while (seconds > 0) {
      const piece = Math.min(seconds, MAX_PRACTICE_SECONDS_PER_ADD);
      const send = mutateAsync({ date: savingDate.current, itemId, seconds: piece, keepalive });
      sends.push(
        send.catch((error: unknown) => {
          // Offline or a server error: put the time back for the next save to
          // send. A 4xx (item deleted, logged out) won't get better, so it's dropped.
          if (!(error instanceof ApiError && error.status < 500)) pending.ms += piece * 1000;
        }),
      );
      seconds -= piece;
    }
    await Promise.all(sends);
  }, []);

  const stop = useCallback(
    (current: Run, at: number) => {
      const saved = save(at);
      unsaved.current.since = null;
      setPausedMs(current.baseMs + at - current.startedAt);
      setRun(null);
      return saved;
    },
    [save],
  );

  // Ticks the display, ends the countdown, and saves every minute.
  useEffect(() => {
    if (!run) return;
    // The planned minutes may have just changed (edited in Items while this
    // runs): count the time so far against the old end before moving it.
    void save(Date.now());
    endsAt.current = plannedMs === null ? Infinity : run.startedAt + plannedMs - run.baseMs;
    const ticker = setInterval(() => {
      const at = Date.now();
      if (plannedMs === null && at - lastTick.current > MAX_GAP_MS) {
        stop(run, lastTick.current);
        setAwayMs(at - lastTick.current);
        return;
      }
      lastTick.current = at;
      if (at >= endsAt.current) {
        stop(run, Math.max(run.startedAt, endsAt.current));
        setTimeUp(true);
        playChime();
      } else {
        setNow(at);
      }
    }, 250);
    const saver = setInterval(() => void save(Date.now()), SAVE_EVERY_MS);
    return () => {
      clearInterval(ticker);
      clearInterval(saver);
    };
  }, [run, plannedMs, save, stop]);

  // Another item's timer started.
  useEffect(() => {
    if (run && !active) stop(run, Date.now());
  }, [active, run, stop]);

  // Midnight: save the time so far under the old day, then start the new day
  // with the timer reset.
  useEffect(() => {
    if (savingDate.current === date) return;
    if (run) stop(run, Date.now());
    else void save(Date.now());
    savingDate.current = date;
    setPausedMs(0);
    setTimeUp(false);
    setAwayMs(null);
  }, [date, run, save, stop]);

  // The current run, for the logout flush.
  const runRef = useRef(run);
  runRef.current = run;

  // Sends what's practised when the page is hidden or closed, and when the
  // timer goes away. Logging out pauses the timer and saves first, so nothing
  // is left to send once the session is gone.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void save(Date.now(), true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    const unregister = registerPracticeTimeFlush(() => {
      const current = runRef.current;
      return current ? stop(current, Date.now()) : save(Date.now());
    });
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      unregister();
      void save(Date.now(), true);
    };
  }, [save, stop]);

  function start() {
    unlockChime();
    const at = Date.now();
    unsaved.current.since = at;
    lastTick.current = at;
    setNow(at);
    setRun({ startedAt: at, baseMs: timeUp ? 0 : pausedMs });
    setTimeUp(false);
    setAwayMs(null);
    onStart();
  }

  function reset() {
    if (run) stop(run, Date.now());
    setPausedMs(0);
    setTimeUp(false);
    setAwayMs(null);
  }

  function keepAway() {
    if (awayMs === null) return;
    unsaved.current.ms += awayMs;
    void save(Date.now());
    setPausedMs((ms) => ms + awayMs);
    setAwayMs(null);
  }

  const elapsedMs = run ? run.baseMs + now - run.startedAt : pausedMs;
  const countdown = plannedMs !== null;
  const shown = countdown
    ? formatClock(timeUp ? 0 : plannedMs - elapsedMs, 'up')
    : formatClock(elapsedMs, 'down');
  const started = run !== null || pausedMs > 0 || timeUp;
  const progress = !countdown ? null : timeUp ? 1 : Math.min(1, elapsedMs / plannedMs);

  return (
    <div className="mt-3 rounded-lg bg-zinc-900/60 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span
          role="timer"
          aria-label={countdown ? 'Time left' : 'Time practised'}
          className={`min-w-16 font-mono text-2xl tabular-nums ${timeUp ? 'text-emerald-400' : ''}`}
        >
          {shown}
        </span>
        {run ? (
          <button
            type="button"
            onClick={() => stop(run, Date.now())}
            className="rounded-md bg-amber-700 px-3 py-1 font-medium hover:bg-amber-600"
          >
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            className="rounded-md bg-emerald-700 px-3 py-1 font-medium hover:bg-emerald-600"
          >
            {started && !timeUp ? 'Resume' : 'Start'}
          </button>
        )}
        <button
          type="button"
          onClick={reset}
          disabled={!started}
          className="rounded-md bg-zinc-700 px-3 py-1 hover:bg-zinc-600 disabled:opacity-50"
        >
          Reset
        </button>
        <span className="ml-auto text-zinc-400">
          {countdown ? `${item.practiceMinutes} min planned` : 'Stopwatch'}
          {savedSeconds > 0 && ` · ${formatPracticeTime(savedSeconds)} today`}
        </span>
      </div>

      {progress !== null && (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-zinc-700" aria-hidden="true">
          <div
            className="h-full rounded-full bg-emerald-500"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      )}

      {awayMs !== null && (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-2">
          <p className="text-zinc-200">
            Paused: you were away {formatPracticeTime(Math.round(awayMs / 1000))}. Count it as
            practice?
          </p>
          <button
            type="button"
            onClick={keepAway}
            className="rounded-md bg-emerald-700 px-2.5 py-1 font-medium hover:bg-emerald-600"
          >
            Keep
          </button>
          <button
            type="button"
            onClick={() => setAwayMs(null)}
            className="rounded-md bg-zinc-700 px-2.5 py-1 hover:bg-zinc-600"
          >
            Discard
          </button>
        </div>
      )}

      <p role="status" className="empty:hidden mt-2 font-medium text-emerald-400">
        {timeUp ? "Time's up!" : ''}
      </p>
      {add.isError && (
        <p role="alert" className="mt-2 text-red-400">
          Could not save practice time: {add.error.message}
        </p>
      )}
    </div>
  );
}
