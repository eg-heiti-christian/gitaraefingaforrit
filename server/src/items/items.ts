import { Router } from 'express';
import {
  compareTagKeys,
  itemRequestSchema,
  suggestNextBpm,
  SUGGESTION_LOG_COUNT,
  type ItemResponse,
} from '@practice/shared';
import { prisma } from '../db.js';
import { Prisma } from '../generated/prisma/client.js';
import { parseBody, sendNotFound } from '../http.js';
import { withRetry } from '../retry.js';
import { deleteTagsIfUnused, TAG_RACE_CODES, upsertTags } from '../tags/tags.js';

// The item's own fields for an ItemResponse, so userId stays on the server.
// The BPM fields come from its logs, through toItemResponses. The tab text is
// served by the tab route alone.
export const itemSelect = {
  id: true,
  name: true,
  description: true,
  targetBpm: true,
  bpmStep: true,
  hasTab: true,
  practiceMinutes: true,
  tags: { select: { name: true, key: true } },
} satisfies Prisma.PracticeItemSelect;

interface ItemRow {
  id: string;
  name: string;
  description: string;
  targetBpm: number | null;
  bpmStep: number;
  hasTab: boolean;
  practiceMinutes: number | null;
  tags: { name: string; key: string }[];
}

type RecentLog = { bpm: number; result: string };

/**
 * The newest SUGGESTION_LOG_COUNT logs of each item, newest first. One query
 * with a window function: a nested `take` in a Prisma select would load every
 * log and cut them in memory. Window functions work in SQLite and Postgres.
 */
async function recentLogs(db: Db, userId: string, itemIds: string[]) {
  const byItem = new Map<string, RecentLog[]>();
  if (itemIds.length === 0) return byItem;
  const rows = await db.$queryRaw<{ itemId: string; bpm: number | bigint; result: string }[]>`
    SELECT "itemId", "bpm", "result" FROM (
      SELECT "itemId", "bpm", "result",
        ROW_NUMBER() OVER (PARTITION BY "itemId" ORDER BY "loggedAt" DESC, "id" DESC) AS "rank"
      FROM "BpmLog"
      WHERE "userId" = ${userId} AND "itemId" IN (${Prisma.join(itemIds)})
    ) AS "ranked"
    WHERE "rank" <= ${SUGGESTION_LOG_COUNT}
    ORDER BY "itemId", "rank"`;
  for (const { itemId, bpm, result } of rows) {
    const logs = byItem.get(itemId) ?? [];
    logs.push({ bpm: Number(bpm), result });
    byItem.set(itemId, logs);
  }
  return byItem;
}

function toItemResponse(item: ItemRow, logs: RecentLog[]): ItemResponse {
  return {
    ...item,
    // Sorted here, not by the database, whose collation differs between
    // SQLite and Postgres.
    tags: item.tags.sort((a, b) => compareTagKeys(a.key, b.key)).map((tag) => tag.name),
    currentBpm: logs[0]?.bpm ?? null,
    suggestion: suggestNextBpm(logs, item.targetBpm, item.bpmStep),
  };
}

/** ItemResponses for the user's items, in the same order, with their BPM fields. */
export async function toItemResponses(
  db: Db,
  userId: string,
  items: ItemRow[],
): Promise<ItemResponse[]> {
  const logs = await recentLogs(db, userId, [...new Set(items.map((item) => item.id))]);
  return items.map((item) => toItemResponse(item, logs.get(item.id) ?? []));
}

export type Db = typeof prisma | Prisma.TransactionClient;

/** Whether the item exists and belongs to the user. */
export async function ownsItem(db: Db, userId: string, itemId: string) {
  const item = await db.practiceItem.findFirst({
    where: { id: itemId, userId },
    select: { id: true },
  });
  return item !== null;
}

export const itemsRouter = Router();

itemsRouter.get('/', async (_req, res) => {
  const userId = res.locals.user.id;
  const rows = await prisma.practiceItem.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: itemSelect,
  });
  const items: ItemResponse[] = await toItemResponses(prisma, userId, rows);
  res.json(items);
});

itemsRouter.post('/', async (req, res) => {
  const data = parseBody(itemRequestSchema, req.body, res);
  if (!data) return;

  const userId = res.locals.user.id;
  const { tags, ...fields } = data;
  const row = await withRetry(
    () =>
      prisma.$transaction(async (tx) =>
        tx.practiceItem.create({
          data: { ...fields, userId, tags: { connect: await upsertTags(tx, userId, tags) } },
          select: itemSelect,
        }),
      ),
    TAG_RACE_CODES,
  );
  // A new item has no logs yet.
  const item: ItemResponse = toItemResponse(row, []);
  res.status(201).json(item);
});

/** The item's current tag ids, or null if it isn't the user's item. */
async function findTagIds(db: Db, userId: string, itemId: string) {
  const item = await db.practiceItem.findFirst({
    where: { id: itemId, userId },
    select: { tags: { select: { id: true } } },
  });
  return item ? item.tags.map((tag) => tag.id) : null;
}

// Update and delete check the item is the user's first, so another user's
// item is never touched and looks the same as one that doesn't exist. Both
// then delete the tags they unlinked, if no other item has them.
itemsRouter.put('/:id', async (req, res) => {
  const data = parseBody(itemRequestSchema, req.body, res);
  if (!data) return;

  // The logs are read with the update, in one transaction, so the answer is
  // what this request saved.
  const userId = res.locals.user.id;
  const itemId = req.params.id;
  const { tags, ...fields } = data;
  const item = await withRetry(
    () =>
      prisma.$transaction(async (tx) => {
        const oldTagIds = await findTagIds(tx, userId, itemId);
        if (!oldTagIds) return null;
        const newTags = await upsertTags(tx, userId, tags);
        const row = await tx.practiceItem.update({
          where: { id: itemId, userId },
          data: { ...fields, tags: { set: newTags } },
          select: itemSelect,
        });
        const kept = new Set(newTags.map((tag) => tag.id));
        await deleteTagsIfUnused(
          tx,
          userId,
          oldTagIds.filter((id) => !kept.has(id)),
        );
        const [response] = await toItemResponses(tx, userId, [row]);
        return response ?? null;
      }),
    TAG_RACE_CODES,
  );
  if (!item) {
    sendNotFound(res, 'Item not found');
    return;
  }
  const body: ItemResponse = item;
  res.json(body);
});

itemsRouter.delete('/:id', async (req, res) => {
  const userId = res.locals.user.id;
  const itemId = req.params.id;
  const deleted = await withRetry(() =>
    prisma.$transaction(async (tx) => {
      const tagIds = await findTagIds(tx, userId, itemId);
      if (!tagIds) return false;
      const { count } = await tx.practiceItem.deleteMany({ where: { id: itemId, userId } });
      await deleteTagsIfUnused(tx, userId, tagIds);
      return count > 0;
    }),
  );
  if (!deleted) {
    sendNotFound(res, 'Item not found');
    return;
  }
  res.status(204).end();
});
