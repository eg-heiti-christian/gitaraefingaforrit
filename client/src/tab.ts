import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TabRequest } from '@practice/shared';
import { fetchTab, saveTab } from './api';
import { useInvalidateItems } from './items';

// Keyed on the user too, so one account's cached tab never shows for another.
const tabKey = (userId: string, itemId: string) => ['tab', userId, itemId] as const;

/** The item's alphaTex source, loaded only once `enabled` (the panel is open). */
export function useTab(userId: string, itemId: string, enabled: boolean) {
  return useQuery({
    queryKey: tabKey(userId, itemId),
    queryFn: () => fetchTab(itemId),
    enabled,
  });
}

// Items are refetched afterwards so their hasTab follows the save.
export function useSaveTab(userId: string, itemId: string) {
  const queryClient = useQueryClient();
  const invalidateItems = useInvalidateItems();
  return useMutation({
    mutationFn: (body: TabRequest) => saveTab(itemId, body),
    onSuccess: (saved) => queryClient.setQueryData(tabKey(userId, itemId), saved),
    onSettled: invalidateItems,
  });
}

/** What a new tab starts as: enough alphaTex to show the shape of it. */
export const STARTER_TAB = String.raw`\title "Riff"
\tempo 90
// Notes are fret.string; :8 sets eighth notes, | ends a bar.
:8 0.6 3.6 5.6 0.5 2.5 3.5 2.5 0.5 |
// Chords go in parentheses; r is a rest.
:4 (0.3 0.2 0.1).2 r |`;
