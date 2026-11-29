import { Router } from 'express';
import {
  DAYS,
  routineDayRequestSchema,
  type ItemResponse,
  type RoutineDayResponse,
  type RoutineResponse,
} from '@practice/shared';
import { prisma } from '../db.js';
import { parseBody, sendNotFound } from '../http.js';
import { itemSelect, toItemResponses } from '../items/items.js';
import { withRetry } from '../retry.js';

const entryFields = { day: true, item: { select: itemSelect } } as const;

/** The day index 0–6 from a route parameter, or null. */
function parseDay(param: string): number | null {
  if (!/^\d$/.test(param)) return null;
  const day = Number(param);
  return day < DAYS.length ? day : null;
}

/**
 * Replaces the day's list, or answers null if an item isn't the user's. Run it
 * with withRetry: two saves of the same day can both insert, and an item can be
 * deleted after the ownership check; the retry then answers 404.
 */
function replaceDay(userId: string, day: number, itemIds: string[]) {
  return prisma.$transaction(async (tx): Promise<ItemResponse[] | null> => {
    // Checks ownership and fetches what the response needs in one query.
    const owned = await tx.practiceItem.findMany({
      where: { userId, id: { in: itemIds } },
      select: itemSelect,
    });
    if (owned.length !== itemIds.length) return null;

    await tx.routineEntry.deleteMany({ where: { userId, day } });
    await tx.routineEntry.createMany({
      data: itemIds.map((itemId, position) => ({ userId, itemId, day, position })),
    });
    const responses = await toItemResponses(tx, userId, owned);
    const byId = new Map(responses.map((item) => [item.id, item]));
    return itemIds.flatMap((id) => byId.get(id) ?? []);
  });
}

export const routineRouter = Router();

routineRouter.get('/', async (_req, res) => {
  const userId = res.locals.user.id;
  const entries = await prisma.routineEntry.findMany({
    where: { userId },
    orderBy: [{ day: 'asc' }, { position: 'asc' }],
    select: entryFields,
  });
  const routine: RoutineResponse = DAYS.map((_name, day) => ({ day, items: [] }));
  const items = await toItemResponses(
    prisma,
    userId,
    entries.map((entry) => entry.item),
  );
  entries.forEach((entry, index) => {
    const item = items[index];
    if (item) routine[entry.day]?.items.push(item);
  });
  res.json(routine);
});

// Replaces the day's whole list, so adding, removing and reordering are all
// one request. Every item must belong to the user; another user's item looks
// the same as one that doesn't exist.
routineRouter.put('/:day', async (req, res) => {
  const day = parseDay(req.params.day);
  if (day === null) {
    sendNotFound(res, 'Day not found');
    return;
  }
  const data = parseBody(routineDayRequestSchema, req.body, res);
  if (!data) return;

  const items = await withRetry(() => replaceDay(res.locals.user.id, day, data.itemIds));

  if (!items) {
    sendNotFound(res, 'Item not found');
    return;
  }
  const body: RoutineDayResponse = { day, items };
  res.json(body);
});
