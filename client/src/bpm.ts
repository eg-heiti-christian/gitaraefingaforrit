import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BpmLogRequest, BpmResult, ItemResponse } from '@practice/shared';
import { deleteBpmLog, fetchBpmLog, logBpm } from './api';
import { allCompletionsKey } from './completions';
import { useInvalidateItems } from './items';

// Keyed on the user too, so one account's cached history never shows for another.
const bpmKey = (itemId: string) => ['bpm', itemId] as const;

export function useBpmLog(userId: string, itemId: string) {
  return useQuery({
    queryKey: [...bpmKey(itemId), userId],
    queryFn: () => fetchBpmLog(itemId),
  });
}

// A log changes the item's current BPM and suggestion, which the items and
// routine show, so those are refetched with the history. On failure too: a
// 404 means the item or entry is gone.
function useInvalidateBpm(itemId: string) {
  const queryClient = useQueryClient();
  const invalidateItems = useInvalidateItems();
  return () =>
    Promise.all([queryClient.invalidateQueries({ queryKey: bpmKey(itemId) }), invalidateItems()]);
}

/**
 * Logs a session. With `date`, the item is also marked done on that day, so
 * the day's completions are refetched, unless a tick is still saving: its own
 * refetch follows when it settles, and one now could undo it on screen.
 */
export function useLogBpm(itemId: string, date?: string) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateBpm(itemId);
  return useMutation({
    mutationFn: (body: Omit<BpmLogRequest, 'date'>) => logBpm(itemId, { ...body, date }),
    onSettled: () =>
      Promise.all([
        invalidate(),
        date &&
          queryClient.isMutating({ mutationKey: allCompletionsKey }) === 0 &&
          queryClient.invalidateQueries({ queryKey: allCompletionsKey }),
      ]),
  });
}

export function useDeleteBpmLog(itemId: string) {
  const invalidate = useInvalidateBpm(itemId);
  return useMutation({
    mutationFn: (logId: string) => deleteBpmLog(itemId, logId),
    onSettled: invalidate,
  });
}

export const RESULT_LABELS: Record<BpmResult, string> = {
  clean: 'Clean',
  shaky: 'Shaky',
  struggled: 'Struggled',
};

/** Whether the item is practised to a tempo, so its BPM controls show. */
export const tracksBpm = (item: ItemResponse) =>
  item.targetBpm !== null || item.currentBpm !== null;

/** e.g. "120 / 160 BPM", "120 BPM", "target 160 BPM", or null. */
export function bpmSummary({ currentBpm, targetBpm }: ItemResponse): string | null {
  if (currentBpm !== null && targetBpm !== null) return `${currentBpm} / ${targetBpm} BPM`;
  if (currentBpm !== null) return `${currentBpm} BPM`;
  if (targetBpm !== null) return `target ${targetBpm} BPM`;
  return null;
}

/** The headline and explanation for an item's suggested next tempo. */
export function describeSuggestion(item: ItemResponse): { title: string; detail: string } | null {
  const { suggestion, targetBpm } = item;
  if (!suggestion) return null;
  const { bpm, reason } = suggestion;
  switch (reason) {
    case 'up':
      return {
        title: `Next: ${bpm} BPM ↑`,
        detail: 'Clean twice in a row, so step it up.',
      };
    case 'hold':
      return {
        title: `Next: stay at ${bpm} BPM`,
        detail:
          targetBpm !== null && bpm >= targetBpm
            ? 'You’re at the target. One more clean session here locks it in.'
            : 'Move up once it’s clean twice in a row.',
      };
    case 'down':
      return {
        title: `Next: back off to ${bpm} BPM ↓`,
        detail: 'You struggled last time. Clean it up a little slower.',
      };
    case 'back-to-clean':
      return {
        title: `Next: back to ${bpm} BPM ↓`,
        detail: 'Struggled twice in a row, so return to a tempo you can play clean.',
      };
    case 'at-target':
      return {
        title: `Target reached: ${targetBpm ?? bpm} BPM`,
        detail: 'Keep it clean here, or raise the target to keep going.',
      };
  }
}
