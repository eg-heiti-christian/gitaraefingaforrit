import { Router } from 'express';
import {
  itemRequestSchema,
  suggestNextBpm,
  SUGGESTION_LOG_COUNT,
  type ItemResponse,
} from '@practice/shared';
import { prisma } from '../db.js';
import type { Prisma } from '../generated/prisma/client.js';
import { parseBody, sendNotFound } from '../http.js';

/**
 * What an ItemResponse is built from: the item's own fields (so userId stays
 * on the server) and its newest logs, for the current BPM and the suggestion.
 */
export const itemSelect = {
  id: true,
  name: true,
  description: true,
  targetBpm: true,
  bpmStep: true,
  bpmLogs: {
    orderBy: [{ loggedAt: 'desc' as const }, { id: 'desc' as const }],
    take: SUGGESTION_LOG_COUNT,
    select: { bpm: true, result: true },
  },
} satisfies Prisma.PracticeItemSelect;

interface ItemRow {
  id: string;
  name: string;
  description: string;
  targetBpm: number | null;
  bpmStep: number;
  bpmLogs: { bpm: number; result: string }[];
}

export function toItemResponse({ bpmLogs, ...item }: ItemRow): ItemResponse {
  return {
    ...item,
    currentBpm: bpmLogs[0]?.bpm ?? null,
    suggestion: suggestNextBpm(bpmLogs, item.targetBpm, item.bpmStep),
  };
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
  const rows = await prisma.practiceItem.findMany({
    where: { userId: res.locals.user.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: itemSelect,
  });
  const items: ItemResponse[] = rows.map(toItemResponse);
  res.json(items);
});

itemsRouter.post('/', async (req, res) => {
  const data = parseBody(itemRequestSchema, req.body, res);
  if (!data) return;

  const row = await prisma.practiceItem.create({
    data: { ...data, userId: res.locals.user.id },
    select: itemSelect,
  });
  const item: ItemResponse = toItemResponse(row);
  res.status(201).json(item);
});

// Update and delete put the owner in the where clause, so another user's item
// is never touched and looks the same as one that doesn't exist.
itemsRouter.put('/:id', async (req, res) => {
  const data = parseBody(itemRequestSchema, req.body, res);
  if (!data) return;

  // updateManyAndReturn can't select relations, so the logs are read after,
  // in the same transaction so the answer is what this request saved.
  const where = { id: req.params.id, userId: res.locals.user.id };
  const row = await prisma.$transaction(async (tx) => {
    const { count } = await tx.practiceItem.updateMany({ where, data });
    return count === 0 ? null : tx.practiceItem.findFirst({ where, select: itemSelect });
  });
  if (!row) {
    sendNotFound(res, 'Item not found');
    return;
  }
  const body: ItemResponse = toItemResponse(row);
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
