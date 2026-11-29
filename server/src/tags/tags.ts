import { tagKey } from '@practice/shared';
import type { Db } from '../items/items.js';

/**
 * Codes the item writes retry on top of withRetry's own. P2025 is a record
 * that was needed but missing. While saving an item, that is either a tag a
 * concurrent request deleted after upsertTags found it (a fresh attempt
 * creates it again), or the item itself deleted after the ownership check (a
 * fresh attempt finds no item and answers 404).
 */
export const TAG_RACE_CODES = ['P2025'] as const;

// Tag rows are locked before a tag is linked and before it's deleted, so a
// request linking a tag and one deleting it as unused take turns. Without the
// locks, on Postgres the delete can miss another request's uncommitted link
// and then remove that link with the tag, losing the tag from an item that
// was just saved. The locks come from real (unchanged) updates, which work on
// SQLite too, where SELECT … FOR UPDATE doesn't exist.

/**
 * The ids of the user's tags with these names, creating the ones they don't
 * have yet, and locked until the transaction ends. An existing tag keeps its
 * spelling. Two requests creating the same tag at once race on the unique key
 * (P2002): run the transaction withRetry.
 */
export async function upsertTags(db: Db, userId: string, names: readonly string[]) {
  const ids: { id: string }[] = [];
  for (const name of names) {
    const key = tagKey(name);
    ids.push(
      await db.tag.upsert({
        where: { userId_key: { userId, key } },
        create: { userId, key, name },
        // Writes the same key, so the row is updated, and so locked.
        update: { key },
        select: { id: true },
      }),
    );
  }
  return ids;
}

/**
 * Deletes those of these tags that no item has any more. Only the tags a
 * request unlinked are checked, and they're locked first: a request that
 * linked one of them has then committed, and the check, a new statement, sees
 * its link.
 */
export async function deleteTagsIfUnused(db: Db, userId: string, ids: readonly string[]) {
  if (ids.length === 0) return;
  const where = { userId, id: { in: [...ids] } };
  await db.tag.updateMany({ where, data: { userId } });
  await db.tag.deleteMany({ where: { ...where, items: { none: {} } } });
}
