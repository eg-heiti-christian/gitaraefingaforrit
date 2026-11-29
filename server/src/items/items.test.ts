import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APIError } from 'better-auth/api';
import { client, EMAIL, signUp } from '../../test/helpers.js';
import { auth } from '../auth/auth.js';
import { prisma } from '../db.js';

// For items that aren't practised to a tempo and have no tags.
const NO_BPM = { targetBpm: null, bpmStep: 5, practiceMinutes: null, tags: [] as string[] };
const ITEM = { name: 'Spider exercise', description: 'Chromatic, all strings', ...NO_BPM };
// What a response adds to the request fields before any BPM or tab.
const UNLOGGED = { currentBpm: null, suggestion: null, hasTab: false };

async function loggedIn(email = EMAIL) {
  const agent = client();
  await signUp(agent, email).expect(200);
  return agent;
}

beforeEach(async () => {
  // Items cascade.
  await prisma.user.deleteMany();
});

describe('without a session', () => {
  it.each([
    ['get', '/api/items'],
    ['post', '/api/items'],
    ['put', '/api/items/some-id'],
    ['delete', '/api/items/some-id'],
  ] as const)('%s %s answers 401', async (method, path) => {
    const res = await client()[method](path).send(ITEM);
    expect(res.status).toBe(401);
    expect(await prisma.practiceItem.count()).toBe(0);
  });

  it('answers 401, not 400, to malformed JSON', async () => {
    const res = await client()
      .post('/api/items')
      .set('Content-Type', 'application/json')
      .send('{"name":');
    expect(res.status).toBe(401);
  });
});

describe('when the session check throws an auth error', () => {
  afterEach(() => vi.restoreAllMocks());

  it('answers with its status code, not 500', async () => {
    vi.spyOn(auth.api, 'getSession').mockRejectedValue(new APIError('UNAUTHORIZED'));
    const res = await client().get('/api/items');
    expect(res.status).toBe(401);
    expect(res.body.error).toEqual(expect.any(String));
  });
});

describe('session cookie', () => {
  // These routes have no Origin check of their own, so SameSite=Lax is what
  // keeps cross-site requests from carrying the session.
  it('is SameSite=Lax', async () => {
    const res = await signUp(client()).expect(200);
    const cookie = res.get('Set-Cookie')?.find((value) => value.includes('session_token='));
    expect(cookie).toMatch(/SameSite=Lax/i);
  });
});

describe('POST /api/items', () => {
  it('creates an item for the logged-in user', async () => {
    const agent = await loggedIn();

    const res = await agent.post('/api/items').send(ITEM);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: expect.any(String), ...ITEM, ...UNLOGGED });
    const stored = await prisma.practiceItem.findUniqueOrThrow({
      where: { id: res.body.id },
      include: { user: true },
    });
    expect(stored.user.email).toBe(EMAIL);
  });

  it('trims the name and description', async () => {
    const agent = await loggedIn();
    const res = await agent
      .post('/api/items')
      .send({ name: '  Scales ', description: ' Major ', ...NO_BPM });
    expect(res.body).toMatchObject({ name: 'Scales', description: 'Major', ...NO_BPM });
  });

  it('accepts an empty description', async () => {
    const agent = await loggedIn();
    const res = await agent.post('/api/items').send({ name: 'Scales', description: '', ...NO_BPM });
    expect(res.status).toBe(201);
    expect(res.body.description).toBe('');
  });

  it('allows duplicate names', async () => {
    const agent = await loggedIn();
    await agent.post('/api/items').send(ITEM).expect(201);
    await agent.post('/api/items').send(ITEM).expect(201);
  });

  it.each([
    ['a blank name', { name: '   ', description: '', ...NO_BPM }],
    ['a name over 100 characters', { name: 'x'.repeat(101), description: '', ...NO_BPM }],
    [
      'a description over 280 characters',
      { name: 'Scales', description: 'x'.repeat(281), ...NO_BPM },
    ],
    ['a missing description', { name: 'Scales', ...NO_BPM }],
    ['a missing name', { description: '', ...NO_BPM }],
    ['a NUL character in the name', { name: 'a\u0000b', description: '', ...NO_BPM }],
    ['a NUL character in the description', { name: 'Scales', description: 'a\u0000b', ...NO_BPM }],
    [
      'a missing targetBpm',
      { name: 'Scales', description: '', bpmStep: 5, practiceMinutes: null, tags: [] },
    ],
    [
      'a missing bpmStep',
      { name: 'Scales', description: '', targetBpm: null, practiceMinutes: null, tags: [] },
    ],
    [
      'a missing practiceMinutes',
      { name: 'Scales', description: '', targetBpm: null, bpmStep: 5, tags: [] },
    ],
    ['practice minutes of 0', { ...ITEM, practiceMinutes: 0 }],
    ['practice minutes above 120', { ...ITEM, practiceMinutes: 121 }],
    ['fractional practice minutes', { ...ITEM, practiceMinutes: 2.5 }],
    ['a target below 20', { ...ITEM, targetBpm: 19 }],
    ['a target above 400', { ...ITEM, targetBpm: 401 }],
    ['a fractional target', { ...ITEM, targetBpm: 120.5 }],
    ['a target as a string', { ...ITEM, targetBpm: '120' }],
    ['a step of 0', { ...ITEM, bpmStep: 0 }],
    ['a step above 20', { ...ITEM, bpmStep: 21 }],
  ])('rejects %s', async (_label, body) => {
    const agent = await loggedIn();
    const res = await agent.post('/api/items').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.practiceItem.count()).toBe(0);
  });

  it('stores a target BPM and step', async () => {
    const agent = await loggedIn();
    const res = await agent.post('/api/items').send({ ...ITEM, targetBpm: 160, bpmStep: 2 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ targetBpm: 160, bpmStep: 2, ...UNLOGGED });
  });

  it('stores practice minutes, and clears them on update', async () => {
    const agent = await loggedIn();
    const res = await agent.post('/api/items').send({ ...ITEM, practiceMinutes: 120 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ practiceMinutes: 120 });

    const updated = await agent
      .put(`/api/items/${res.body.id}`)
      .send({ ...ITEM, practiceMinutes: null })
      .expect(200);
    expect(updated.body).toMatchObject({ practiceMinutes: null });
  });

  it('accepts a name and description at the limits', async () => {
    const agent = await loggedIn();
    const res = await agent
      .post('/api/items')
      .send({ name: 'x'.repeat(100), description: 'x'.repeat(280), ...NO_BPM });
    expect(res.status).toBe(201);
  });

  it('answers malformed JSON with a JSON error', async () => {
    const agent = await loggedIn();
    const res = await agent
      .post('/api/items')
      .set('Content-Type', 'application/json')
      .send('{"name":');
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.practiceItem.count()).toBe(0);
  });

  it('ignores a userId in the body', async () => {
    const victim = await loggedIn('victim@example.com');
    const { body: victimItem } = await victim.post('/api/items').send(ITEM).expect(201);
    const { userId: victimId } = await prisma.practiceItem.findUniqueOrThrow({
      where: { id: victimItem.id },
    });

    const agent = await loggedIn();
    const res = await agent.post('/api/items').send({ ...ITEM, userId: victimId });

    expect(res.status).toBe(201);
    const stored = await prisma.practiceItem.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(stored.userId).not.toBe(victimId);
  });
});

describe('GET /api/items', () => {
  it('lists only your own items, newest first', async () => {
    const other = await loggedIn('other@example.com');
    await other
      .post('/api/items')
      .send({ name: 'Not mine', description: '', ...NO_BPM })
      .expect(201);

    const agent = await loggedIn();
    const { body: older } = await agent
      .post('/api/items')
      .send({ name: 'Older', description: '', ...NO_BPM })
      .expect(201);
    const { body: newer } = await agent
      .post('/api/items')
      .send({ name: 'Newer', description: '', ...NO_BPM })
      .expect(201);
    // Set apart explicitly: both could land in the same millisecond.
    await prisma.practiceItem.update({
      where: { id: older.id },
      data: { createdAt: new Date(Date.now() - 60_000) },
    });

    const res = await agent.get('/api/items');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([newer, older]);
  });

  it('answers an empty list when you have no items', async () => {
    const agent = await loggedIn();
    const res = await agent.get('/api/items');
    expect(res.body).toEqual([]);
  });
});

describe('PUT /api/items/:id', () => {
  it('updates the item', async () => {
    const agent = await loggedIn();
    const { body: item } = await agent.post('/api/items').send(ITEM).expect(201);

    const res = await agent
      .put(`/api/items/${item.id}`)
      .send({ name: ' Renamed ', description: '', ...NO_BPM });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: item.id,
      name: 'Renamed',
      description: '',
      ...NO_BPM,
      ...UNLOGGED,
    });
    const list = await agent.get('/api/items');
    expect(list.body).toEqual([res.body]);
  });

  it('rejects invalid input and leaves the item unchanged', async () => {
    const agent = await loggedIn();
    const { body: item } = await agent.post('/api/items').send(ITEM).expect(201);

    const res = await agent
      .put(`/api/items/${item.id}`)
      .send({ name: 'No description', ...NO_BPM });

    expect(res.status).toBe(400);
    const list = await agent.get('/api/items');
    expect(list.body).toEqual([item]);
  });

  it('answers 404 for an item that does not exist', async () => {
    const agent = await loggedIn();
    const res = await agent.put('/api/items/missing').send(ITEM);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Item not found' });
  });

  it("answers 404 for another user's item and leaves it unchanged", async () => {
    const owner = await loggedIn('owner@example.com');
    const { body: item } = await owner.post('/api/items').send(ITEM).expect(201);

    const agent = await loggedIn();
    const res = await agent
      .put(`/api/items/${item.id}`)
      .send({ name: 'Stolen', description: 'Stolen', ...NO_BPM });

    expect(res.status).toBe(404);
    const list = await owner.get('/api/items');
    expect(list.body).toEqual([item]);
  });
});

describe('DELETE /api/items/:id', () => {
  it('deletes the item', async () => {
    const agent = await loggedIn();
    const { body: item } = await agent.post('/api/items').send(ITEM).expect(201);

    const res = await agent.delete(`/api/items/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.practiceItem.count()).toBe(0);
  });

  it('answers 404 for an item that does not exist', async () => {
    const agent = await loggedIn();
    const res = await agent.delete('/api/items/missing');
    expect(res.status).toBe(404);
  });

  it("answers 404 for another user's item and leaves it in place", async () => {
    const owner = await loggedIn('owner@example.com');
    const { body: item } = await owner.post('/api/items').send(ITEM).expect(201);

    const agent = await loggedIn();
    const res = await agent.delete(`/api/items/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.practiceItem.count()).toBe(1);
  });
});

describe('tags', () => {
  const tagNames = async () =>
    (await prisma.tag.findMany({ orderBy: { key: 'asc' } })).map((tag) => tag.name);

  it('are returned sorted, trimmed, with repeats in another case dropped', async () => {
    const agent = await loggedIn();
    const res = await agent
      .post('/api/items')
      .send({ ...ITEM, tags: ['Sweep  picking ', 'arpeggios', 'SWEEP PICKING'] })
      .expect(201);

    expect(res.body.tags).toEqual(['arpeggios', 'Sweep picking']);
    expect((await agent.get('/api/items')).body[0].tags).toEqual(['arpeggios', 'Sweep picking']);
  });

  it('match ignoring case and keep the first spelling', async () => {
    const agent = await loggedIn();
    await agent
      .post('/api/items')
      .send({ ...ITEM, tags: ['CAGED'] })
      .expect(201);
    const res = await agent
      .post('/api/items')
      .send({ ...ITEM, tags: ['caged'] })
      .expect(201);

    expect(res.body.tags).toEqual(['CAGED']);
    expect(await tagNames()).toEqual(['CAGED']);
  });

  it('are replaced on update, and unused ones are deleted', async () => {
    const agent = await loggedIn();
    const { body: item } = await agent
      .post('/api/items')
      .send({ ...ITEM, tags: ['scales', 'legato'] })
      .expect(201);

    const res = await agent
      .put(`/api/items/${item.id}`)
      .send({ ...ITEM, tags: ['scales', 'tapping'] })
      .expect(200);

    expect(res.body.tags).toEqual(['scales', 'tapping']);
    expect(await tagNames()).toEqual(['scales', 'tapping']);
  });

  it('take a new spelling once the old one is unused', async () => {
    const agent = await loggedIn();
    const { body: item } = await agent
      .post('/api/items')
      .send({ ...ITEM, tags: ['Scales'] })
      .expect(201);
    await agent
      .put(`/api/items/${item.id}`)
      .send({ ...ITEM, tags: [] })
      .expect(200);

    const res = await agent
      .put(`/api/items/${item.id}`)
      .send({ ...ITEM, tags: ['scales'] })
      .expect(200);
    expect(res.body.tags).toEqual(['scales']);
  });

  it('stay while another item uses them, and go with the last item deleted', async () => {
    const agent = await loggedIn();
    const { body: first } = await agent
      .post('/api/items')
      .send({ ...ITEM, tags: ['scales'] })
      .expect(201);
    const { body: second } = await agent
      .post('/api/items')
      .send({ ...ITEM, tags: ['scales'] })
      .expect(201);
    expect(await prisma.tag.count()).toBe(1);

    await agent.delete(`/api/items/${first.id}`).expect(204);
    expect(await tagNames()).toEqual(['scales']);
    await agent.delete(`/api/items/${second.id}`).expect(204);
    expect(await prisma.tag.count()).toBe(0);
  });

  it("are per user: another user's tag of the same name is separate", async () => {
    const other = await loggedIn('other@example.com');
    await other
      .post('/api/items')
      .send({ ...ITEM, tags: ['Scales'] })
      .expect(201);

    const agent = await loggedIn();
    const res = await agent
      .post('/api/items')
      .send({ ...ITEM, tags: ['scales'] })
      .expect(201);

    expect(res.body.tags).toEqual(['scales']);
    expect(await prisma.tag.count()).toBe(2);
    expect((await other.get('/api/items')).body[0].tags).toEqual(['Scales']);
  });

  // A tag with no items is what another request sees between looking a tag up
  // and linking it; cleaning up after this item must leave it alone.
  it.each(['update', 'delete'] as const)(
    "an item's %s only deletes the tags it unlinked",
    async (action) => {
      const agent = await loggedIn();
      const { body: item } = await agent
        .post('/api/items')
        .send({ ...ITEM, tags: ['legato'] })
        .expect(201);
      const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
      await prisma.tag.create({ data: { userId: user.id, key: 'tapping', name: 'tapping' } });

      if (action === 'update') {
        await agent
          .put(`/api/items/${item.id}`)
          .send({ ...ITEM, tags: [] })
          .expect(200);
      } else {
        await agent.delete(`/api/items/${item.id}`).expect(204);
      }

      expect(await tagNames()).toEqual(['tapping']);
    },
  );

  it("a PUT to another user's item creates no tags", async () => {
    const owner = await loggedIn('owner@example.com');
    const { body: item } = await owner.post('/api/items').send(ITEM).expect(201);

    const agent = await loggedIn();
    await agent
      .put(`/api/items/${item.id}`)
      .send({ ...ITEM, tags: ['stolen'] })
      .expect(404);
    expect(await prisma.tag.count()).toBe(0);
  });

  it('accept ten tags of 30 characters', async () => {
    const agent = await loggedIn();
    const tags = Array.from({ length: 10 }, (_, i) => `${i}`.padEnd(30, 'x'));
    const res = await agent
      .post('/api/items')
      .send({ ...ITEM, tags })
      .expect(201);
    expect(res.body.tags).toEqual(tags);
  });

  it('count repeats once toward the limit', async () => {
    const agent = await loggedIn();
    const tags = [...Array.from({ length: 10 }, (_, i) => `tag ${i}`), 'TAG 0'];
    await agent
      .post('/api/items')
      .send({ ...ITEM, tags })
      .expect(201);
  });

  it.each([
    ['a missing tags key', { ...ITEM, tags: undefined }],
    ['tags that are not a list', { ...ITEM, tags: 'scales' }],
    ['more than ten tags', { ...ITEM, tags: Array.from({ length: 11 }, (_, i) => `tag ${i}`) }],
    ['more than 50 tags, even all repeats', { ...ITEM, tags: Array(51).fill('scales') }],
    // Refused by length before any tag is parsed, so it costs little.
    [
      'a very long list of tags',
      { ...ITEM, tags: Array.from({ length: 10_000 }, (_, i) => `${i}`) },
    ],
    ['a tag over 30 characters', { ...ITEM, tags: ['x'.repeat(31)] }],
    ['an empty tag', { ...ITEM, tags: ['  '] }],
    ['a tag with a comma', { ...ITEM, tags: ['scales, arpeggios'] }],
    ['a tag with a NUL character', { ...ITEM, tags: ['a\u0000b'] }],
    ['a tag that is not text', { ...ITEM, tags: [5] }],
  ])('reject %s', async (_label, body) => {
    const agent = await loggedIn();
    const res = await agent.post('/api/items').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(await prisma.practiceItem.count()).toBe(0);
    expect(await prisma.tag.count()).toBe(0);
  });
});

describe('deleting a user', () => {
  it('deletes their items and tags too', async () => {
    const agent = await loggedIn();
    await agent
      .post('/api/items')
      .send({ ...ITEM, tags: ['scales'] })
      .expect(201);

    await prisma.user.deleteMany();

    expect(await prisma.practiceItem.count()).toBe(0);
    expect(await prisma.tag.count()).toBe(0);
  });
});
