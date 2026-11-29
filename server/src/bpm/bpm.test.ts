import { beforeEach, describe, expect, it } from 'vitest';
import { client, EMAIL, signUp } from '../../test/helpers.js';
import { prisma } from '../db.js';

const ITEM = {
  name: 'Spider exercise',
  description: '',
  targetBpm: 160,
  bpmStep: 5,
  practiceMinutes: null,
  tags: [],
};

async function loggedIn(email = EMAIL) {
  const agent = client();
  await signUp(agent, email).expect(200);
  return agent;
}

type Agent = Awaited<ReturnType<typeof loggedIn>>;

async function createItem(agent: Agent) {
  const res = await agent.post('/api/items').send(ITEM).expect(201);
  return res.body.id as string;
}

async function logBpm(agent: Agent, itemId: string, bpm: number, result = 'clean') {
  const res = await agent.post(`/api/items/${itemId}/bpm`).send({ bpm, result }).expect(201);
  // Set apart explicitly: logs could land in the same millisecond.
  await prisma.bpmLog.update({
    where: { id: res.body.id },
    data: { loggedAt: new Date(Date.now() + (await prisma.bpmLog.count()) * 1000) },
  });
  return res.body.id as string;
}

async function getItem(agent: Agent) {
  const res = await agent.get('/api/items').expect(200);
  return res.body[0];
}

beforeEach(async () => {
  // Items and logs cascade.
  await prisma.user.deleteMany();
});

describe('without a session', () => {
  it.each([
    ['get', '/api/items/some-id/bpm'],
    ['post', '/api/items/some-id/bpm'],
    ['delete', '/api/items/some-id/bpm/log-id'],
  ] as const)('%s %s answers 401', async (method, path) => {
    const res = await client()[method](path).send({ bpm: 120, result: 'clean' });
    expect(res.status).toBe(401);
  });
});

describe('POST /api/items/:itemId/bpm', () => {
  it('logs a session', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);

    const res = await agent.post(`/api/items/${itemId}/bpm`).send({ bpm: 120, result: 'shaky' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(String),
      bpm: 120,
      result: 'shaky',
      loggedAt: expect.any(String),
    });
    expect(new Date(res.body.loggedAt).toISOString()).toBe(res.body.loggedAt);
    const stored = await prisma.bpmLog.findUniqueOrThrow({
      where: { id: res.body.id },
      include: { user: true },
    });
    expect(stored).toMatchObject({ itemId, bpm: 120, result: 'shaky' });
    expect(stored.user.email).toBe(EMAIL);
  });

  it.each([
    ['a missing bpm', { result: 'clean' }],
    ['a missing result', { bpm: 120 }],
    ['a bpm below 20', { bpm: 19, result: 'clean' }],
    ['a bpm above 400', { bpm: 401, result: 'clean' }],
    ['a fractional bpm', { bpm: 120.5, result: 'clean' }],
    ['a bpm as a string', { bpm: '120', result: 'clean' }],
    ['an unknown result', { bpm: 120, result: 'great' }],
  ])('rejects %s', async (_label, body) => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    const res = await agent.post(`/api/items/${itemId}/bpm`).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.bpmLog.count()).toBe(0);
  });

  it('answers 404 for an item that does not exist', async () => {
    const agent = await loggedIn();
    const res = await agent.post('/api/items/missing/bpm').send({ bpm: 120, result: 'clean' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Item not found' });
  });

  it("answers 404 for another user's item and logs nothing", async () => {
    const owner = await loggedIn('owner@example.com');
    const itemId = await createItem(owner);

    const agent = await loggedIn();
    const res = await agent.post(`/api/items/${itemId}/bpm`).send({ bpm: 120, result: 'clean' });

    expect(res.status).toBe(404);
    expect(await prisma.bpmLog.count()).toBe(0);
  });
});

describe('GET /api/items/:itemId/bpm', () => {
  it("lists the item's logs, oldest first", async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    const otherItemId = await createItem(agent);
    const first = await logBpm(agent, itemId, 110);
    const second = await logBpm(agent, itemId, 115, 'struggled');
    await logBpm(agent, otherItemId, 90);

    const res = await agent.get(`/api/items/${itemId}/bpm`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { id: first, bpm: 110, result: 'clean', loggedAt: expect.any(String) },
      { id: second, bpm: 115, result: 'struggled', loggedAt: expect.any(String) },
    ]);
  });

  it('answers an empty list before the first log', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    const res = await agent.get(`/api/items/${itemId}/bpm`);
    expect(res.body).toEqual([]);
  });

  it("answers 404 for another user's item", async () => {
    const owner = await loggedIn('owner@example.com');
    const itemId = await createItem(owner);
    await logBpm(owner, itemId, 120);

    const agent = await loggedIn();
    const res = await agent.get(`/api/items/${itemId}/bpm`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Item not found' });
  });
});

describe('DELETE /api/items/:itemId/bpm/:logId', () => {
  it('deletes the log entry', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    const logId = await logBpm(agent, itemId, 120);

    const res = await agent.delete(`/api/items/${itemId}/bpm/${logId}`);

    expect(res.status).toBe(204);
    expect(await prisma.bpmLog.count()).toBe(0);
  });

  it('answers 404 for a log of a different item', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    const otherItemId = await createItem(agent);
    const logId = await logBpm(agent, itemId, 120);

    const res = await agent.delete(`/api/items/${otherItemId}/bpm/${logId}`);

    expect(res.status).toBe(404);
    expect(await prisma.bpmLog.count()).toBe(1);
  });

  it("answers 404 for another user's log and leaves it in place", async () => {
    const owner = await loggedIn('owner@example.com');
    const itemId = await createItem(owner);
    const logId = await logBpm(owner, itemId, 120);

    const agent = await loggedIn();
    const res = await agent.delete(`/api/items/${itemId}/bpm/${logId}`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Log entry not found' });
    expect(await prisma.bpmLog.count()).toBe(1);
  });
});

describe('current BPM and suggestion on items', () => {
  it('follow the newest logs', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    await logBpm(agent, itemId, 120);
    await logBpm(agent, itemId, 120);

    expect(await getItem(agent)).toMatchObject({
      currentBpm: 120,
      targetBpm: 160,
      suggestion: { bpm: 125, reason: 'up', burstBpm: 138 },
    });
  });

  it('fall back to the previous log after a delete, and to null after the last', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    const first = await logBpm(agent, itemId, 120);
    const second = await logBpm(agent, itemId, 130, 'struggled');
    expect(await getItem(agent)).toMatchObject({ currentBpm: 130, suggestion: { reason: 'down' } });

    await agent.delete(`/api/items/${itemId}/bpm/${second}`).expect(204);
    expect(await getItem(agent)).toMatchObject({ currentBpm: 120, suggestion: { bpm: 120 } });

    await agent.delete(`/api/items/${itemId}/bpm/${first}`).expect(204);
    expect(await getItem(agent)).toMatchObject({ currentBpm: null, suggestion: null });
  });

  it("come from each item's own logs", async () => {
    const agent = await loggedIn();
    const a = await createItem(agent);
    const b = await createItem(agent);
    await logBpm(agent, a, 100);
    await logBpm(agent, b, 140, 'struggled');
    await logBpm(agent, a, 100);

    const res = await agent.get('/api/items').expect(200);

    const byId = new Map(res.body.map((item: { id: string }) => [item.id, item]));
    expect(byId.get(a)).toMatchObject({ currentBpm: 100, suggestion: { bpm: 105, reason: 'up' } });
    expect(byId.get(b)).toMatchObject({
      currentBpm: 140,
      suggestion: { bpm: 135, reason: 'down' },
    });
  });

  it('only look at the newest 10 logs', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    // The only clean session below 140 is the 11th newest, so it's out of reach.
    await logBpm(agent, itemId, 120);
    for (let i = 0; i < 8; i++) await logBpm(agent, itemId, 135, 'shaky');
    await logBpm(agent, itemId, 140, 'struggled');
    await logBpm(agent, itemId, 140, 'struggled');

    expect(await getItem(agent)).toMatchObject({
      currentBpm: 140,
      suggestion: { bpm: 130, reason: 'back-to-clean' },
    });
  });

  it('show on routine items too', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    await logBpm(agent, itemId, 120);
    await agent
      .put('/api/routine/0')
      .send({ itemIds: [itemId] })
      .expect(200);

    const res = await agent.get('/api/routine');

    expect(res.body[0].items[0]).toMatchObject({ currentBpm: 120, suggestion: { bpm: 120 } });
  });

  it("follow the item's step after an update", async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    await logBpm(agent, itemId, 120);
    await logBpm(agent, itemId, 120);

    const res = await agent.put(`/api/items/${itemId}`).send({ ...ITEM, bpmStep: 10 });

    expect(res.body).toMatchObject({ bpmStep: 10, currentBpm: 120, suggestion: { bpm: 130 } });
  });
});

describe('deleting an item', () => {
  it('deletes its logs too', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    await logBpm(agent, itemId, 120);

    await agent.delete(`/api/items/${itemId}`).expect(204);

    expect(await prisma.bpmLog.count()).toBe(0);
  });
});
