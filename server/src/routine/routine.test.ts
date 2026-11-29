import { beforeEach, describe, expect, it } from 'vitest';
import type { ItemResponse } from '@practice/shared';
import { client, EMAIL, signUp } from '../../test/helpers.js';
import { prisma } from '../db.js';

type Agent = ReturnType<typeof client>;

async function loggedIn(email = EMAIL) {
  const agent = client();
  await signUp(agent, email).expect(200);
  return agent;
}

async function addItem(agent: Agent, name: string): Promise<ItemResponse> {
  const res = await agent
    .post('/api/items')
    .send({ name, description: '', targetBpm: null, bpmStep: 5, practiceMinutes: null, tags: [] })
    .expect(201);
  return res.body as ItemResponse;
}

const emptyWeek = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, items: [] }));

beforeEach(async () => {
  // Items and routine entries cascade.
  await prisma.user.deleteMany();
});

describe('without a session', () => {
  it.each([
    ['get', '/api/routine'],
    ['put', '/api/routine/0'],
  ] as const)('%s %s answers 401', async (method, path) => {
    const res = await client()[method](path).send({ itemIds: [] });
    expect(res.status).toBe(401);
    expect(await prisma.routineEntry.count()).toBe(0);
  });
});

describe('GET /api/routine', () => {
  it('answers seven empty days for a new account', async () => {
    const agent = await loggedIn();
    const res = await agent.get('/api/routine');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(emptyWeek);
  });

  it("includes each item's tags", async () => {
    const agent = await loggedIn();
    const { body: item } = await agent
      .post('/api/items')
      .send({
        name: 'A',
        description: '',
        targetBpm: null,
        bpmStep: 5,
        practiceMinutes: null,
        tags: ['scales'],
      })
      .expect(201);
    await agent
      .put('/api/routine/3')
      .send({ itemIds: [item.id] })
      .expect(200);

    const res = await agent.get('/api/routine');
    expect(res.body[3].items[0].tags).toEqual(['scales']);
  });

  it("does not show another user's routine", async () => {
    const other = await loggedIn('other@example.com');
    const item = await addItem(other, 'Not mine');
    await other
      .put('/api/routine/0')
      .send({ itemIds: [item.id] })
      .expect(200);

    const agent = await loggedIn();
    const res = await agent.get('/api/routine');
    expect(res.body).toEqual(emptyWeek);
  });
});

describe('PUT /api/routine/:day', () => {
  it('sets the day in the order sent', async () => {
    const agent = await loggedIn();
    const a = await addItem(agent, 'A');
    const b = await addItem(agent, 'B');
    const c = await addItem(agent, 'C');

    const res = await agent.put('/api/routine/2').send({ itemIds: [c.id, a.id, b.id] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ day: 2, items: [c, a, b] });
    const routine = await agent.get('/api/routine');
    expect(routine.body[2]).toEqual({ day: 2, items: [c, a, b] });
  });

  it('reorders and removes items', async () => {
    const agent = await loggedIn();
    const a = await addItem(agent, 'A');
    const b = await addItem(agent, 'B');
    const c = await addItem(agent, 'C');
    await agent
      .put('/api/routine/0')
      .send({ itemIds: [a.id, b.id, c.id] })
      .expect(200);

    const res = await agent.put('/api/routine/0').send({ itemIds: [c.id, a.id] });

    expect(res.body.items).toEqual([c, a]);
    expect(await prisma.routineEntry.count()).toBe(2);
  });

  it('clears the day with an empty list', async () => {
    const agent = await loggedIn();
    const a = await addItem(agent, 'A');
    await agent
      .put('/api/routine/6')
      .send({ itemIds: [a.id] })
      .expect(200);

    const res = await agent.put('/api/routine/6').send({ itemIds: [] });

    expect(res.body).toEqual({ day: 6, items: [] });
    expect(await prisma.routineEntry.count()).toBe(0);
  });

  it('puts the same item on several days and leaves other days alone', async () => {
    const agent = await loggedIn();
    const a = await addItem(agent, 'A');
    await agent
      .put('/api/routine/0')
      .send({ itemIds: [a.id] })
      .expect(200);
    await agent
      .put('/api/routine/4')
      .send({ itemIds: [a.id] })
      .expect(200);

    const res = await agent.get('/api/routine');

    expect(res.body[0].items).toEqual([a]);
    expect(res.body[4].items).toEqual([a]);
    expect(res.body[1].items).toEqual([]);
  });

  it.each([
    ['duplicate ids', (id: string) => ({ itemIds: [id, id] })],
    ['a non-array', () => ({ itemIds: 'abc' })],
    ['a missing itemIds', () => ({})],
    ['an empty id', () => ({ itemIds: [''] })],
    ['more than 50 ids', () => ({ itemIds: Array.from({ length: 51 }, (_, i) => `id${i}`) })],
  ])('rejects %s with 400', async (_label, makeBody) => {
    const agent = await loggedIn();
    const a = await addItem(agent, 'A');
    const res = await agent.put('/api/routine/0').send(makeBody(a.id));
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.routineEntry.count()).toBe(0);
  });

  it.each(['7', '-1', 'abc', '01', '1.5'])('answers 404 for day %s', async (day) => {
    const agent = await loggedIn();
    const res = await agent.put(`/api/routine/${day}`).send({ itemIds: [] });
    expect(res.status).toBe(404);
  });

  it('answers 404 for an item that does not exist and leaves the day unchanged', async () => {
    const agent = await loggedIn();
    const a = await addItem(agent, 'A');
    await agent
      .put('/api/routine/0')
      .send({ itemIds: [a.id] })
      .expect(200);

    const res = await agent.put('/api/routine/0').send({ itemIds: ['missing'] });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Item not found' });
    const routine = await agent.get('/api/routine');
    expect(routine.body[0].items).toEqual([a]);
  });

  it("answers 404 for another user's item", async () => {
    const owner = await loggedIn('owner@example.com');
    const theirs = await addItem(owner, 'Theirs');

    const agent = await loggedIn();
    const mine = await addItem(agent, 'Mine');
    const res = await agent.put('/api/routine/0').send({ itemIds: [mine.id, theirs.id] });

    expect(res.status).toBe(404);
    expect(await prisma.routineEntry.count()).toBe(0);
  });

  it("does not touch another user's entries for the same day", async () => {
    const other = await loggedIn('other@example.com');
    const theirs = await addItem(other, 'Theirs');
    await other
      .put('/api/routine/0')
      .send({ itemIds: [theirs.id] })
      .expect(200);

    const agent = await loggedIn();
    await agent.put('/api/routine/0').send({ itemIds: [] }).expect(200);

    const routine = await other.get('/api/routine');
    expect(routine.body[0].items).toEqual([theirs]);
  });
});

describe('deleting', () => {
  it('an item removes it from every day', async () => {
    const agent = await loggedIn();
    const a = await addItem(agent, 'A');
    const b = await addItem(agent, 'B');
    await agent
      .put('/api/routine/0')
      .send({ itemIds: [a.id, b.id] })
      .expect(200);
    await agent
      .put('/api/routine/3')
      .send({ itemIds: [a.id] })
      .expect(200);

    await agent.delete(`/api/items/${a.id}`).expect(204);

    const res = await agent.get('/api/routine');
    expect(res.body[0].items).toEqual([b]);
    expect(res.body[3].items).toEqual([]);
  });

  it('a user removes their routine', async () => {
    const agent = await loggedIn();
    const a = await addItem(agent, 'A');
    await agent
      .put('/api/routine/0')
      .send({ itemIds: [a.id] })
      .expect(200);

    await prisma.user.deleteMany();

    expect(await prisma.routineEntry.count()).toBe(0);
  });
});
