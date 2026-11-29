import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DayPracticeTimeResponse } from '@practice/shared';
import { addPracticeTime, fetchPracticeTime } from './api';

// Keyed on the user too, so one account's cached day never shows for another.
const practiceTimeKey = (userId: string, date: string) => ['practice-time', userId, date] as const;

export function usePracticeTime(userId: string, date: string) {
  return useQuery({
    queryKey: practiceTimeKey(userId, date),
    queryFn: () => fetchPracticeTime(date),
  });
}

type AddVariables = { date: string; itemId: string; seconds: number; keepalive?: boolean };

/**
 * Adds seconds practised to an item's day. The total updates straight away,
 * and every cached day is refetched once the last pending add settles, which
 * also drops one that failed (adds around midnight go to two days).
 */
export function useAddPracticeTime(userId: string) {
  const queryClient = useQueryClient();
  const userKey = ['practice-time', userId] as const;

  return useMutation({
    mutationKey: userKey,
    mutationFn: ({ date, itemId, seconds, keepalive }: AddVariables) =>
      addPracticeTime(date, itemId, { seconds }, keepalive),
    onMutate: async ({ date, itemId, seconds }) => {
      const queryKey = practiceTimeKey(userId, date);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<DayPracticeTimeResponse>(queryKey, (day) => {
        if (!day) return day;
        const current = day.items.find((entry) => entry.itemId === itemId)?.seconds ?? 0;
        const rest = day.items.filter((entry) => entry.itemId !== itemId);
        return { ...day, items: [...rest, { itemId, seconds: current + seconds }] };
      });
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: userKey }) === 1)
        return queryClient.invalidateQueries({ queryKey: userKey });
    },
  });
}

// Running timers register here so logging out can save their time while the
// session still exists; saving on unmount would be too late.
const flushes = new Set<() => Promise<void>>();

export function registerPracticeTimeFlush(flush: () => Promise<void>) {
  flushes.add(flush);
  return () => {
    flushes.delete(flush);
  };
}

/** Saves every timer's unsent practice time; never rejects. */
export async function flushPracticeTime() {
  await Promise.allSettled([...flushes].map((flush) => flush()));
}

/** "45 s", "12 min", "1 h 5 min". */
export function formatPracticeTime(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`;
}

/**
 * A clock reading: "4:05", or "1:02:03" past an hour. A countdown rounds up,
 * so it reads 0:00 only once time is up; a stopwatch rounds down, so it reads
 * 0:01 only after a full second.
 */
export function formatClock(ms: number, round: 'up' | 'down'): string {
  const total = Math.max(0, (round === 'up' ? Math.ceil : Math.floor)(ms / 1000));
  const s = String(total % 60).padStart(2, '0');
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
