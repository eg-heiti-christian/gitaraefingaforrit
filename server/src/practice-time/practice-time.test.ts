import { beforeEach, describe, expect, it } from 'vitest';
import { client, EMAIL, signUp } from '../../test/helpers.js';
import { prisma } from '../db.js';

const ITEM = {
  name: 'Spider exercise',
  description: '',
  targetBpm: null,
  bpmStep: 5,
  practiceMinutes: 10,
  tags: [],
};
const DATE = '2026-11-28';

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

beforeEach(async () => {
  // Items and practice time cascade.
  await prisma.user.deleteMany();
});

describe('without a session', () => {
  it.each([
    ['get', `/api/practice-time/${DATE}`],
    ['post', `/api/practice-time/${DATE}/some-id`],
  ] as const)('%s %s answers 401', async (method, path) => {
    const res = await client()[method](path).send({ seconds: 60 });
    expect(res.status).toBe(401);
    expect(await prisma.practiceTime.count()).toBe(0);
  });
});

describe('practice time', () => {
  it('adds up per item and date, and lists that date only', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent);
    const b = await createItem(agent);

    const first = await agent.post(`/api/practice-time/${DATE}/${a}`).send({ seconds: 90 });
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ itemId: a, seconds: 90 });
    const second = await agent.post(`/api/practice-time/${DATE}/${a}`).send({ seconds: 30 });
    expect(second.body).toEqual({ itemId: a, seconds: 120 });
    await agent.post(`/api/practice-time/${DATE}/${b}`).send({ seconds: 5 }).expect(200);
    await agent.post(`/api/practice-time/2026-11-29/${b}`).send({ seconds: 7 }).expect(200);

    const res = await agent.get(`/api/practice-time/${DATE}`);
    expect(res.status).toBe(200);
    expect(res.body.date).toBe(DATE);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items).toEqual(
      expect.arrayContaining([
        { itemId: a, seconds: 120 },
        { itemId: b, seconds: 5 },
      ]),
    );
    const empty = await agent.get('/api/practice-time/2026-11-30');
    expect(empty.body).toEqual({ date: '2026-11-30', items: [] });
  });

  it('counts concurrent first adds once each', async () => {
    const agent = await loggedIn();
    const a = await createItem(agent);
    await Promise.all([
      agent.post(`/api/practice-time/${DATE}/${a}`).send({ seconds: 10 }).expect(200),
      agent.post(`/api/practice-time/${DATE}/${a}`).send({ seconds: 20 }).expect(200),
    ]);
    const row = await prisma.practiceTime.findFirstOrThrow({ where: { itemId: a } });
    expect(row.seconds).toBe(30);
  });

  it("answers 404 for another user's item and keeps their time to themselves", async () => {
    const owner = await loggedIn('owner@example.com');
    const itemId = await createItem(owner);
    await owner.post(`/api/practice-time/${DATE}/${itemId}`).send({ seconds: 60 }).expect(200);

    const agent = await loggedIn();
    const res = await agent.post(`/api/practice-time/${DATE}/${itemId}`).send({ seconds: 60 });
    expect(res.status).toBe(404);
    const missing = await agent.post(`/api/practice-time/${DATE}/nope`).send({ seconds: 60 });
    expect(missing.status).toBe(404);

    const list = await agent.get(`/api/practice-time/${DATE}`);
    expect(list.body.items).toEqual([]);
    const row = await prisma.practiceTime.findFirstOrThrow({ where: { itemId } });
    expect(row.seconds).toBe(60);
  });

  it.each([
    ['an impossible date', '2026-02-30', { seconds: 60 }],
    ['a malformed date', 'today', { seconds: 60 }],
    ['zero seconds', DATE, { seconds: 0 }],
    ['negative seconds', DATE, { seconds: -5 }],
    ['fractional seconds', DATE, { seconds: 1.5 }],
    ['more than four hours', DATE, { seconds: 4 * 60 * 60 + 1 }],
    ['seconds as a string', DATE, { seconds: '60' }],
    ['no seconds', DATE, {}],
  ])('rejects %s', async (_label, date, body) => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    const res = await agent.post(`/api/practice-time/${date}/${itemId}`).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.practiceTime.count()).toBe(0);
  });

  it('rejects an invalid date on GET', async () => {
    const agent = await loggedIn();
    expect((await agent.get('/api/practice-time/2026-13-01')).status).toBe(400);
  });

  it('goes with the item when it is deleted', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    await agent.post(`/api/practice-time/${DATE}/${itemId}`).send({ seconds: 60 }).expect(200);
    await agent.delete(`/api/items/${itemId}`).expect(204);
    expect(await prisma.practiceTime.count()).toBe(0);
  });
});
