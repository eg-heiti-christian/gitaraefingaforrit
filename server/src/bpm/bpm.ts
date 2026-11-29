import { Router } from 'express';
import { bpmLogRequestSchema, type BpmLogRequest, type BpmLogResponse } from '@practice/shared';
import { prisma } from '../db.js';
import { parseBody, sendNotFound } from '../http.js';
import { withRetry } from '../retry.js';
import { markDone } from '../completions/completions.js';
import { ownsItem } from '../items/items.js';

const logFields = { id: true, bpm: true, result: true, loggedAt: true } as const;

function toLogResponse(log: {
  id: string;
  bpm: number;
  result: string;
  loggedAt: Date;
}): BpmLogResponse {
  // result is only ever written through bpmLogRequestSchema.
  return {
    ...log,
    result: log.result as BpmLogResponse['result'],
    loggedAt: log.loggedAt.toISOString(),
  };
}

/**
 * Logs a session, and marks the item done on `date` if given, or answers null
 * if the item isn't the user's. Run it with withRetry: if the item is deleted
 * after the check, the insert fails on the foreign key and the retry answers null.
 */
function createLog(userId: string, itemId: string, { date, ...data }: BpmLogRequest) {
  return prisma.$transaction(async (tx) => {
    if (!(await ownsItem(tx, userId, itemId))) return null;
    const log = await tx.bpmLog.create({ data: { ...data, userId, itemId }, select: logFields });
    if (date) await markDone(tx, userId, itemId, date);
    return log;
  });
}

// Mounted under /api/items/:itemId/bpm. Another user's item, or a log of one,
// looks the same as one that doesn't exist.
export const bpmRouter = Router({ mergeParams: true });

bpmRouter.get('/', async (req, res) => {
  const { itemId } = req.params as { itemId: string };
  const userId = res.locals.user.id;
  if (!(await ownsItem(prisma, userId, itemId))) {
    sendNotFound(res, 'Item not found');
    return;
  }
  const logs = await prisma.bpmLog.findMany({
    where: { itemId, userId },
    orderBy: [{ loggedAt: 'asc' }, { id: 'asc' }],
    select: logFields,
  });
  const body: BpmLogResponse[] = logs.map(toLogResponse);
  res.json(body);
});

bpmRouter.post('/', async (req, res) => {
  const { itemId } = req.params as { itemId: string };
  const data = parseBody(bpmLogRequestSchema, req.body, res);
  if (!data) return;

  const log = await withRetry(() => createLog(res.locals.user.id, itemId, data));
  if (!log) {
    sendNotFound(res, 'Item not found');
    return;
  }
  const body: BpmLogResponse = toLogResponse(log);
  res.status(201).json(body);
});

bpmRouter.delete('/:logId', async (req, res) => {
  const { itemId, logId } = req.params as { itemId: string; logId: string };
  const { count } = await prisma.bpmLog.deleteMany({
    where: { id: logId, itemId, userId: res.locals.user.id },
  });
  if (count === 0) {
    sendNotFound(res, 'Log entry not found');
    return;
  }
  res.status(204).end();
});
