import { beforeEach, describe, expect, it } from 'vitest';
import { client, EMAIL, signUp } from '../../test/helpers.js';
import { prisma } from '../db.js';

const ITEM = {
  name: 'Spider exercise',
  description: '',
  targetBpm: null as number | null,
  bpmStep: 5,
  practiceMinutes: null,
  tags: [],
};
const DATE = '2026-11-28';

async function loggedIn(email = EMAIL) {
  const agent = client();
  await signUp(agent, email).expect(200);
  return agent;
}

type Agent = Awaited<ReturnType<typeof loggedIn>>;

async function createItem(agent: Agent, item = ITEM) {
  const res = await agent.post('/api/items').send(item).expect(201);
  return res.body.id as string;
}

beforeEach(async () => {
  // Items and completions cascade.
  await prisma.user.deleteMany();
});

describe('without a session', () => {
  it.each([
    ['get', `/api/completions/${DATE}`],
    ['put', `/api/completions/${DATE}/some-id`],
    ['delete', `/api/completions/${DATE}/some-id`],
  ] as const)('%s %s answers 401', async (method, path) => {
    const res = await client()[method](path);
    expect(res.status).toBe(401);
    expect(await prisma.practiceCompletion.count()).toBe(0);
  });
});

describe('marking items done', () => {
  it('marks an item done on the date and lists it for that date only', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent);
    const b = await createItem(agent);

    await agent.put(`/api/completions/${DATE}/${b}`).expect(204);
    await agent.put(`/api/completions/${DATE}/${a}`).expect(204);

    const res = await agent.get(`/api/completions/${DATE}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ date: DATE, itemIds: [b, a] });
    const other = await agent.get('/api/completions/2026-11-29');
    expect(other.body).toEqual({ date: '2026-11-29', itemIds: [] });
  });

  it('is idempotent', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent);

    await agent.put(`/api/completions/${DATE}/${a}`).expect(204);
    await agent.put(`/api/completions/${DATE}/${a}`).expect(204);
    await Promise.all([
      agent.put(`/api/completions/${DATE}/${a}`),
      agent.put(`/api/completions/${DATE}/${a}`),
    ]);

    expect(await prisma.practiceCompletion.count()).toBe(1);
  });

  it('undoes a completion, and undoing again is fine', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent);
    await agent.put(`/api/completions/${DATE}/${a}`).expect(204);

    await agent.delete(`/api/completions/${DATE}/${a}`).expect(204);
    await agent.delete(`/api/completions/${DATE}/${a}`).expect(204);

    const res = await agent.get(`/api/completions/${DATE}`);
    expect(res.body.itemIds).toEqual([]);
  });

  it('only undoes the given date', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent);
    await agent.put(`/api/completions/${DATE}/${a}`).expect(204);
    await agent.put(`/api/completions/2026-11-27/${a}`).expect(204);

    await agent.delete(`/api/completions/${DATE}/${a}`).expect(204);

    expect((await agent.get('/api/completions/2026-11-27')).body.itemIds).toEqual([a]);
  });

  it.each(['2026-13-01', '2026-02-30', '28-11-2026', 'today', '2026-11-28T00:00'])(
    'answers 400 for the date %s',
    async (date) => {
      const agent = await loggedIn();
      const a = await createItem(agent);
      expect((await agent.get(`/api/completions/${date}`)).status).toBe(400);
      expect((await agent.put(`/api/completions/${date}/${a}`)).status).toBe(400);
      expect((await agent.delete(`/api/completions/${date}/${a}`)).status).toBe(400);
      expect(await prisma.practiceCompletion.count()).toBe(0);
    },
  );

  it('answers 404 for an item that does not exist', async () => {
    const agent = await loggedIn();
    const res = await agent.put(`/api/completions/${DATE}/missing`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Item not found' });
  });
});

describe("another user's data", () => {
  it('is not listed', async () => {
    const owner = await loggedIn('owner@example.com');
    const theirs = await createItem(owner);
    await owner.put(`/api/completions/${DATE}/${theirs}`).expect(204);

    const agent = await loggedIn();
    const res = await agent.get(`/api/completions/${DATE}`);

    expect(res.body.itemIds).toEqual([]);
  });

  it('cannot be marked done or undone', async () => {
    const owner = await loggedIn('owner@example.com');
    const theirs = await createItem(owner);
    await owner.put(`/api/completions/${DATE}/${theirs}`).expect(204);

    const agent = await loggedIn();
    expect((await agent.put(`/api/completions/2026-11-27/${theirs}`)).status).toBe(404);
    expect((await agent.delete(`/api/completions/${DATE}/${theirs}`)).status).toBe(404);

    expect(await prisma.practiceCompletion.count()).toBe(1);
  });
});

describe('deleting an item', () => {
  it('deletes its completions too', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent);
    await agent.put(`/api/completions/${DATE}/${a}`).expect(204);

    await agent.delete(`/api/items/${a}`).expect(204);

    expect(await prisma.practiceCompletion.count()).toBe(0);
  });
});

describe('logging a BPM with a date', () => {
  it('marks the item done on that date', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent, { ...ITEM, targetBpm: 160 });

    await agent
      .post(`/api/items/${a}/bpm`)
      .send({ bpm: 120, result: 'clean', date: DATE })
      .expect(201);
    await agent
      .post(`/api/items/${a}/bpm`)
      .send({ bpm: 120, result: 'clean', date: DATE })
      .expect(201);

    expect((await agent.get(`/api/completions/${DATE}`)).body.itemIds).toEqual([a]);
  });

  it('does not mark it done without a date', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent, { ...ITEM, targetBpm: 160 });

    await agent.post(`/api/items/${a}/bpm`).send({ bpm: 120, result: 'clean' }).expect(201);

    expect(await prisma.practiceCompletion.count()).toBe(0);
  });

  it('rejects an invalid date and logs nothing', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent, { ...ITEM, targetBpm: 160 });

    const res = await agent
      .post(`/api/items/${a}/bpm`)
      .send({ bpm: 120, result: 'clean', date: '2026-02-30' });

    expect(res.status).toBe(400);
    expect(await prisma.bpmLog.count()).toBe(0);
  });
});
