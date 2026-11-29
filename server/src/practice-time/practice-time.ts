import { Router } from 'express';
import {
  localDateSchema,
  practiceTimeAddSchema,
  type DayPracticeTimeResponse,
  type PracticeTimeResponse,
} from '@practice/shared';
import { prisma } from '../db.js';
import { parseBody, sendNotFound } from '../http.js';
import { ownsItem } from '../items/items.js';
import { withRetry } from '../retry.js';

export const practiceTimeRouter = Router();

practiceTimeRouter.get('/:date', async (req, res) => {
  const date = parseBody(localDateSchema, req.params.date, res);
  if (!date) return;
  const rows = await prisma.practiceTime.findMany({
    where: { userId: res.locals.user.id, date },
    orderBy: { itemId: 'asc' },
    select: { itemId: true, seconds: true },
  });
  const body: DayPracticeTimeResponse = { date, items: rows };
  res.json(body);
});

// Adds the seconds to the item's total for the date and answers the new total.
// Another user's item looks the same as one that doesn't exist. Run with
// withRetry: two first adds can race on the unique key, which rolls back the
// whole transaction, so a retry never counts the same seconds twice.
practiceTimeRouter.post('/:date/:itemId', async (req, res) => {
  const date = parseBody(localDateSchema, req.params.date, res);
  if (!date) return;
  const data = parseBody(practiceTimeAddSchema, req.body, res);
  if (!data) return;
  const userId = res.locals.user.id;
  const { itemId } = req.params;

  const total = await withRetry(() =>
    prisma.$transaction(async (tx) => {
      if (!(await ownsItem(tx, userId, itemId))) return null;
      return tx.practiceTime.upsert({
        where: { itemId_date: { itemId, date }, userId },
        create: { userId, itemId, date, seconds: data.seconds },
        update: { seconds: { increment: data.seconds } },
        select: { itemId: true, seconds: true },
      });
    }),
  );
  if (!total) {
    sendNotFound(res, 'Item not found');
    return;
  }
  const body: PracticeTimeResponse = total;
  res.json(body);
});
