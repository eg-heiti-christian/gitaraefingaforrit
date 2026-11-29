import { Router } from 'express';
import {
  itemRequestSchema,
  suggestNextBpm,
  SUGGESTION_LOG_COUNT,
  type ItemResponse,
} from '@practice/shared';
import { prisma } from '../db.js';
import { Prisma } from '../generated/prisma/client.js';
import { parseBody, sendNotFound } from '../http.js';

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
} satisfies Prisma.PracticeItemSelect;

interface ItemRow {
  id: string;
  name: string;
  description: string;
  targetBpm: number | null;
  bpmStep: number;
  hasTab: boolean;
  practiceMinutes: number | null;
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

  const row = await prisma.practiceItem.create({
    data: { ...data, userId: res.locals.user.id },
    select: itemSelect,
  });
  // A new item has no logs yet.
  const item: ItemResponse = toItemResponse(row, []);
  res.status(201).json(item);
});

// Update and delete put the owner in the where clause, so another user's item
// is never touched and looks the same as one that doesn't exist.
itemsRouter.put('/:id', async (req, res) => {
  const data = parseBody(itemRequestSchema, req.body, res);
  if (!data) return;

  // The logs are read with the update, in one transaction, so the answer is
  // what this request saved.
  const userId = res.locals.user.id;
  const where = { id: req.params.id, userId };
  const [item] = await prisma.$transaction(async (tx) => {
    const rows = await tx.practiceItem.updateManyAndReturn({ where, data, select: itemSelect });
    return toItemResponses(tx, userId, rows);
  });
  if (!item) {
    sendNotFound(res, 'Item not found');
    return;
  }
  const body: ItemResponse = item;
  res.json(body);
});

itemsRouter.delete('/:id', async (req, res) => {
  const { count } = await prisma.practiceItem.deleteMany({
    where: { id: req.params.id, userId: res.locals.user.id },
  });
  if (count === 0) {
    sendNotFound(res, 'Item not found');
    return;
  }
  res.status(204).end();
});
