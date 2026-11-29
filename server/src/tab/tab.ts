import { Router } from 'express';
import { tabRequestSchema, type TabResponse } from '@practice/shared';
import { prisma } from '../db.js';
import { parseBody, sendNotFound } from '../http.js';

// Mounted under /api/items/:itemId/tab. The owner is in every where clause,
// so another user's item looks the same as one that doesn't exist.
export const tabRouter = Router({ mergeParams: true });

tabRouter.get('/', async (req, res) => {
  const { itemId } = req.params as { itemId: string };
  const item = await prisma.practiceItem.findFirst({
    where: { id: itemId, userId: res.locals.user.id },
    select: { tab: true },
  });
  if (!item) {
    sendNotFound(res, 'Item not found');
    return;
  }
  const body: TabResponse = item;
  res.json(body);
});

tabRouter.put('/', async (req, res) => {
  const data = parseBody(tabRequestSchema, req.body, res);
  if (!data) return;

  const { itemId } = req.params as { itemId: string };
  const { count } = await prisma.practiceItem.updateMany({
    where: { id: itemId, userId: res.locals.user.id },
    data: { tab: data.tab, hasTab: data.tab !== '' },
  });
  if (count === 0) {
    sendNotFound(res, 'Item not found');
    return;
  }
  const body: TabResponse = { tab: data.tab };
  res.json(body);
});
