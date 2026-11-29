import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ItemRequest } from '@practice/shared';
import { createItem, deleteItem, fetchItems, updateItem } from './api';
import { allRoutineKey } from './routine';

// Keyed on the user too, so one account's cached items never show for another.
const allItemsKey = ['items'] as const;

export function useItems(userId: string) {
  return useQuery({ queryKey: [...allItemsKey, userId], queryFn: fetchItems });
}

export function useCreateItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: allItemsKey }),
  });
}

// Update and delete refetch on failure too: a 404 means the item is gone, and
// the refetch drops the stale row. The routine shows items too, so it's
// refetched as well, unless a routine save is in flight: that save refetches
// it when it settles, and refetching now could undo its change on screen.
export function useInvalidateItems() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: allItemsKey }),
      queryClient.isMutating({ mutationKey: allRoutineKey }) === 0 &&
        queryClient.invalidateQueries({ queryKey: allRoutineKey }),
    ]);
}

export function useUpdateItem(id: string) {
  const invalidate = useInvalidateItems();
  return useMutation({
    mutationFn: (body: ItemRequest) => updateItem(id, body),
    onSettled: invalidate,
  });
}

export function useDeleteItem(id: string) {
  const invalidate = useInvalidateItems();
  return useMutation({
    mutationFn: () => deleteItem(id),
    onSettled: invalidate,
  });
}
