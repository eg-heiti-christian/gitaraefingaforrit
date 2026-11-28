import { Router } from 'express';
import { itemRequestSchema, type ItemResponse } from '@practice/shared';
import { prisma } from '../db.js';
import { parseBody, sendNotFound } from '../http.js';

// The fields of ItemResponse, so userId stays on the server.
export const itemFields = { id: true, name: true, description: true } as const;

export const itemsRouter = Router();

itemsRouter.get('/', async (_req, res) => {
  const items: ItemResponse[] = await prisma.practiceItem.findMany({
    where: { userId: res.locals.user.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: itemFields,
  });
  res.json(items);
});

itemsRouter.post('/', async (req, res) => {
  const data = parseBody(itemRequestSchema, req.body, res);
  if (!data) return;

  const item: ItemResponse = await prisma.practiceItem.create({
    data: { ...data, userId: res.locals.user.id },
    select: itemFields,
  });
  res.status(201).json(item);
});

// Update and delete put the owner in the where clause, so another user's item
// is never touched and looks the same as one that doesn't exist.
itemsRouter.put('/:id', async (req, res) => {
  const data = parseBody(itemRequestSchema, req.body, res);
  if (!data) return;

  const [item] = await prisma.practiceItem.updateManyAndReturn({
    where: { id: req.params.id, userId: res.locals.user.id },
    data,
    select: itemFields,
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
