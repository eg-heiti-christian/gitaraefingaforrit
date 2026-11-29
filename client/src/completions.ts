import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DayCompletionsResponse } from '@practice/shared';
import { fetchCompletions, setDone } from './api';

export const allCompletionsKey = ['completions'] as const;

// Keyed on the user too, so one account's cached day never shows for another.
const completionsKey = (userId: string, date: string) =>
  [...allCompletionsKey, userId, date] as const;

export function useCompletions(userId: string, date: string) {
  return useQuery({
    queryKey: completionsKey(userId, date),
    queryFn: () => fetchCompletions(date),
  });
}

/**
 * Ticks an item done or not for the date. The checkbox updates straight away;
 * the day's changes are sent one at a time, so a quick tick and untick reach
 * the server in order, and the day is refetched after the last pending change,
 * which also undoes a failed one.
 */
export function useSetDone(userId: string, date: string) {
  const queryClient = useQueryClient();
  const queryKey = completionsKey(userId, date);

  return useMutation({
    mutationKey: queryKey,
    scope: { id: `completions-${userId}-${date}` },
    mutationFn: ({ itemId, done }: { itemId: string; done: boolean }) =>
      setDone(date, itemId, done),
    onMutate: async ({ itemId, done }) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<DayCompletionsResponse>(queryKey, (day) => {
        if (!day) return day;
        const rest = day.itemIds.filter((id) => id !== itemId);
        return { ...day, itemIds: done ? [...rest, itemId] : rest };
      });
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: queryKey }) === 1)
        return queryClient.invalidateQueries({ queryKey });
    },
  });
}
