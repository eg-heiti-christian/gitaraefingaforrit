import { Router } from 'express';
import { localDateSchema, type DayCompletionsResponse } from '@practice/shared';
import { prisma } from '../db.js';
import { parseBody, sendNotFound } from '../http.js';
import { ownsItem, type Db } from '../items/items.js';
import { withRetry } from '../retry.js';

/**
 * Marks the item done on the date; marking it again changes nothing. The
 * caller checks the item is the user's; the user is in the where clause too,
 * so another user's completion is never matched.
 */
export function markDone(db: Db, userId: string, itemId: string, date: string) {
  return db.practiceCompletion.upsert({
    where: { itemId_date: { itemId, date }, userId },
    create: { userId, itemId, date },
    update: {},
  });
}

export const completionsRouter = Router();

completionsRouter.get('/:date', async (req, res) => {
  const date = parseBody(localDateSchema, req.params.date, res);
  if (!date) return;
  const completions = await prisma.practiceCompletion.findMany({
    where: { userId: res.locals.user.id, date },
    orderBy: { createdAt: 'asc' },
    select: { itemId: true },
  });
  const body: DayCompletionsResponse = { date, itemIds: completions.map((c) => c.itemId) };
  res.json(body);
});

// Marking done and undoing are both idempotent. Another user's item looks the
// same as one that doesn't exist. Run with withRetry: two marks can race on the
// unique key, and the item can be deleted after the check (the retry answers 404).
completionsRouter.put('/:date/:itemId', async (req, res) => {
  const date = parseBody(localDateSchema, req.params.date, res);
  if (!date) return;
  const userId = res.locals.user.id;
  const { itemId } = req.params;

  const done = await withRetry(() =>
    prisma.$transaction(async (tx) => {
      if (!(await ownsItem(tx, userId, itemId))) return false;
      await markDone(tx, userId, itemId, date);
      return true;
    }),
  );
  if (!done) {
    sendNotFound(res, 'Item not found');
    return;
  }
  res.status(204).end();
});

completionsRouter.delete('/:date/:itemId', async (req, res) => {
  const date = parseBody(localDateSchema, req.params.date, res);
  if (!date) return;
  const userId = res.locals.user.id;
  const { itemId } = req.params;

  if (!(await ownsItem(prisma, userId, itemId))) {
    sendNotFound(res, 'Item not found');
    return;
  }
  await prisma.practiceCompletion.deleteMany({ where: { userId, itemId, date } });
  res.status(204).end();
});
