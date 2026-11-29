import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_TAB_LENGTH } from '@practice/shared';
import { client, EMAIL, signUp } from '../../test/helpers.js';
import { prisma } from '../db.js';

const ITEM = {
  name: 'Riff',
  description: '',
  targetBpm: null,
  bpmStep: 5,
  practiceMinutes: null,
  tags: [],
};
// Line breaks and indentation are kept as written.
const TAB = '\\title "Riff"\n\\tempo 90\n.\n  0.6.4 3.6.4 5.6.4 0.5.4 |';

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
  // Items cascade.
  await prisma.user.deleteMany();
});

describe('without a session', () => {
  it.each([
    ['get', '/api/items/some-id/tab'],
    ['put', '/api/items/some-id/tab'],
  ] as const)('%s %s answers 401', async (method, path) => {
    const res = await client()[method](path).send({ tab: TAB });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/items/:itemId/tab', () => {
  it('is empty for a new item', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);

    const res = await agent.get(`/api/items/${itemId}/tab`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ tab: '' });
  });

  it('answers 404 for an unknown item', async () => {
    const agent = await loggedIn();
    const res = await agent.get('/api/items/no-such-item/tab');
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/items/:itemId/tab', () => {
  it('saves the tab as written', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);

    const res = await agent.put(`/api/items/${itemId}/tab`).send({ tab: TAB });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ tab: TAB });
    expect((await agent.get(`/api/items/${itemId}/tab`).expect(200)).body).toEqual({ tab: TAB });
  });

  it('clears the tab with an empty string', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    await agent.put(`/api/items/${itemId}/tab`).send({ tab: TAB }).expect(200);

    await agent.put(`/api/items/${itemId}/tab`).send({ tab: '' }).expect(200);

    expect((await agent.get(`/api/items/${itemId}/tab`).expect(200)).body).toEqual({ tab: '' });
    expect((await agent.get('/api/items').expect(200)).body[0].hasTab).toBe(false);
  });

  it('saves a tab of only whitespace as none', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    await agent.put(`/api/items/${itemId}/tab`).send({ tab: TAB }).expect(200);

    const res = await agent.put(`/api/items/${itemId}/tab`).send({ tab: ' \n\t ' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ tab: '' });
    expect((await agent.get('/api/items').expect(200)).body[0].hasTab).toBe(false);
  });

  it('accepts a tab at the length limit', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    const tab = 'x'.repeat(MAX_TAB_LENGTH);

    await agent.put(`/api/items/${itemId}/tab`).send({ tab }).expect(200);
  });

  it.each([
    ['too long', { tab: 'x'.repeat(MAX_TAB_LENGTH + 1) }],
    ['containing NUL', { tab: 'a\0b' }],
    ['not a string', { tab: 42 }],
    ['missing', {}],
  ])('refuses a tab %s', async (_label, body) => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);

    const res = await agent.put(`/api/items/${itemId}/tab`).send(body);

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.practiceItem.findUniqueOrThrow({ where: { id: itemId } })).toMatchObject({
      tab: '',
    });
  });

  it('answers 404 for an unknown item', async () => {
    const agent = await loggedIn();
    const res = await agent.put('/api/items/no-such-item/tab').send({ tab: TAB });
    expect(res.status).toBe(404);
  });
});

describe("another user's item", () => {
  it('can be neither read nor written', async () => {
    const owner = await loggedIn();
    const itemId = await createItem(owner);
    await owner.put(`/api/items/${itemId}/tab`).send({ tab: TAB }).expect(200);
    const other = await loggedIn('other@example.com');

    expect((await other.get(`/api/items/${itemId}/tab`)).status).toBe(404);
    expect((await other.put(`/api/items/${itemId}/tab`).send({ tab: '' })).status).toBe(404);
    expect((await owner.get(`/api/items/${itemId}/tab`).expect(200)).body).toEqual({ tab: TAB });
  });
});

describe('hasTab on items', () => {
  it('follows the tab in the item list and the routine, without the text', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    await agent
      .put('/api/routine/0')
      .send({ itemIds: [itemId] })
      .expect(200);

    const before = await agent.get('/api/items').expect(200);
    expect(before.body[0].hasTab).toBe(false);

    await agent.put(`/api/items/${itemId}/tab`).send({ tab: TAB }).expect(200);

    const items = await agent.get('/api/items').expect(200);
    expect(items.body[0].hasTab).toBe(true);
    expect(items.body[0]).not.toHaveProperty('tab');
    const routine = await agent.get('/api/routine').expect(200);
    expect(routine.body[0].items[0].hasTab).toBe(true);
    expect(routine.body[0].items[0]).not.toHaveProperty('tab');
  });

  it('is kept when the item is edited', async () => {
    const agent = await loggedIn();
    const itemId = await createItem(agent);
    await agent.put(`/api/items/${itemId}/tab`).send({ tab: TAB }).expect(200);

    const res = await agent
      .put(`/api/items/${itemId}`)
      .send({ ...ITEM, name: 'Renamed' })
      .expect(200);

    expect(res.body.hasTab).toBe(true);
    expect((await agent.get(`/api/items/${itemId}/tab`).expect(200)).body).toEqual({ tab: TAB });
  });
});
