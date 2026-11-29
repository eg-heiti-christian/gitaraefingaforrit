import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toLocalDate, type ItemResponse, type RoutineResponse } from '@practice/shared';
import { fetchRoutine, setRoutineDay } from './api';

// Keyed on the user too, so one account's cached routine never shows for another.
export const allRoutineKey = ['routine'] as const;

export function useRoutine(userId: string) {
  return useQuery({ queryKey: [...allRoutineKey, userId], queryFn: fetchRoutine });
}

/** Today in the browser's local time: `day` 0 = Monday, and `date` as YYYY-MM-DD. */
function currentDay() {
  const now = new Date();
  return { day: (now.getDay() + 6) % 7, date: toLocalDate(now) };
}

/** Today, updated at midnight and when the tab becomes visible again. */
export function useToday() {
  const [today, setToday] = useState(currentDay);
  useEffect(() => {
    // Keeps the same object while the date is unchanged, so nothing re-renders.
    const update = () =>
      setToday((previous) => {
        const next = currentDay();
        return next.date === previous.date ? previous : next;
      });
    let timer: ReturnType<typeof setTimeout>;
    // Reschedules every time it fires, even if the day hasn't changed (the
    // timer fired early or the clock moved), so it never stops checking.
    const schedule = () => {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      // A second past midnight, so a timer that fires slightly early still lands after it.
      timer = setTimeout(
        () => {
          update();
          schedule();
        },
        midnight.getTime() - now.getTime() + 1000,
      );
    };
    schedule();
    document.addEventListener('visibilitychange', update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return today;
}

/** Today's index, 0 = Monday. */
export const useTodayIndex = () => useToday().day;

/** The day's next list, or the same array to leave it unchanged. */
type Change = (items: ItemResponse[]) => ItemResponse[];

/**
 * Changes one day's list. The cache is updated straight away so reordering
 * feels instant, and the whole list is then saved. Each change starts from the
 * cached list, not the one on screen, so quick clicks build on each other, and
 * a day's saves go one at a time so they reach the server in order.
 *
 * A failed save isn't rolled back by hand: later saves may already include
 * its change, so only the server knows what was kept. The refetch after the
 * last pending save shows that, and the error stays until the next change.
 */
export function useSetRoutineDay(userId: string, day: number) {
  const queryClient = useQueryClient();
  const queryKey = [...allRoutineKey, userId];
  // Kept here, not read from the mutation, which only reports its latest save:
  // an earlier save failing while a later one waits would show nothing.
  const [error, setError] = useState<Error | null>(null);

  const mutation = useMutation({
    mutationKey: allRoutineKey,
    scope: { id: `routine-${userId}-${day}` },
    mutationFn: (items: ItemResponse[]) =>
      setRoutineDay(day, { itemIds: items.map((item) => item.id) }),
    onError: setError,
    // Only after the last pending change, so a refetch can't briefly undo a
    // newer change that's still in flight.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: allRoutineKey }) === 1)
        return queryClient.invalidateQueries({ queryKey: allRoutineKey });
    },
  });

  async function change(update: Change) {
    // Cancelled first, so a refetch in flight can't land over this change.
    await queryClient.cancelQueries({ queryKey: allRoutineKey });
    const previous = queryClient.getQueryData<RoutineResponse>(queryKey)?.[day]?.items;
    if (!previous) return;
    const items = update(previous);
    if (items === previous) return;
    setError(null);
    queryClient.setQueryData<RoutineResponse>(queryKey, (routine) =>
      routine?.map((entry) => (entry.day === day ? { day, items } : entry)),
    );
    mutation.mutate(items);
  }

  return { change, error };
}
