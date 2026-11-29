import { beforeEach, describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import { compareTagKeys, itemRequestSchema, tabRequestSchema } from '@practice/shared';
import type { ItemResponse } from '@practice/shared';
import { client, EMAIL, signUp } from '../../test/helpers.js';
import { prisma } from '../db.js';
import { DRILLS } from './drills.js';
import { STARTER_ITEMS } from './solos.js';
import { seedDrills } from './seed.js';

function parseTab(tex: string) {
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.logErrors = false;
  importer.initFromString(tex, new alphaTab.Settings());
  try {
    return importer.readScore();
  } catch (err) {
    // alphaTab's message only says to check the diagnostics; show them.
    const { lexerDiagnostics, parserDiagnostics, semanticDiagnostics } = err as Record<
      string,
      { items: { message: string; severity: number; start?: { line: number; col: number } }[] }
    >;
    const errors = [lexerDiagnostics, parserDiagnostics, semanticDiagnostics]
      .flatMap((diagnostics) => diagnostics?.items ?? [])
      .filter((d) => d.severity > 0)
      .map((d) => `${d.start?.line}:${d.start?.col} ${d.message}`);
    throw new Error(errors.length ? errors.join('\n') : String(err), { cause: err });
  }
}

async function createUser(email: string) {
  return prisma.user.create({ data: { id: email, name: 'Player', email } });
}

describe('STARTER_ITEMS', () => {
  it('have unique names', () => {
    const names = STARTER_ITEMS.map((drill) => drill.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(STARTER_ITEMS.map((drill) => [drill.name, drill] as const))(
    '%s is a valid item',
    (_, drill) => {
      expect(itemRequestSchema.parse(drill)).toEqual({
        name: drill.name,
        description: drill.description,
        targetBpm: drill.targetBpm,
        bpmStep: drill.bpmStep,
        practiceMinutes: drill.practiceMinutes,
        tags: drill.tags,
      });
      expect(tabRequestSchema.parse({ tab: drill.tab }).tab).toBe(drill.tab);
    },
  );

  it.each(
    STARTER_ITEMS.filter((drill) => drill.tab !== '').map((drill) => [drill.name, drill] as const),
  )('%s has tab that parses, at its target tempo, with full bars', (_, drill) => {
    const score = parseTab(drill.tab);
    expect(score.tempo).toBe(drill.targetBpm);
    // Every voice that has notes fills its bar exactly.
    const bars = score.tracks.flatMap((track) => track.staves.flatMap((staff) => staff.bars));
    for (const bar of bars) {
      for (const voice of bar.voices.filter((v) => !v.isEmpty)) {
        const last = voice.beats[voice.beats.length - 1]!;
        expect(last.playbackStart + last.playbackDuration, `bar ${bar.index + 1}`).toBe(
          bar.masterBar.calculateDuration(),
        );
      }
    }
  });
});

it('STARTER_ITEMS all have practice minutes', () => {
  expect(STARTER_ITEMS.every((item) => typeof item.practiceMinutes === 'number')).toBe(true);
});

it('STARTER_ITEMS all have tags', () => {
  expect(STARTER_ITEMS.filter((item) => item.tags.length === 0)).toEqual([]);
});

describe('seedDrills', () => {
  beforeEach(async () => {
    // Items cascade.
    await prisma.user.deleteMany();
  });

  it('adds every item with its tab, listed in practice order', async () => {
    const agent = client();
    await signUp(agent).expect(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    const result = await seedDrills(user.id, STARTER_ITEMS);

    expect(result).toEqual({ added: STARTER_ITEMS.map((d) => d.name), skipped: [] });
    const res = await agent.get('/api/items').expect(200);
    const items = res.body as ItemResponse[];
    expect(items.map((item) => item.name)).toEqual(STARTER_ITEMS.map((d) => d.name));
    expect(items.map((item) => item.hasTab)).toEqual(STARTER_ITEMS.map((d) => d.tab !== ''));
    expect(items.map((item) => item.tags)).toEqual(
      STARTER_ITEMS.map((d) => [...d.tags].sort(compareTagKeys)),
    );
    // One row per tag, shared by every item that has it.
    const distinct = new Set(STARTER_ITEMS.flatMap((d) => d.tags));
    expect(await prisma.tag.count({ where: { userId: user.id } })).toBe(distinct.size);
  });

  it('saves practice minutes, and a drill without them as a stopwatch', async () => {
    const user = await createUser('player@example.com');
    const [first, second] = DRILLS;
    await seedDrills(user.id, [
      { ...first!, practiceMinutes: 7 },
      { ...second!, practiceMinutes: undefined },
    ]);

    const items = await prisma.practiceItem.findMany({
      where: { userId: user.id },
      select: { name: true, practiceMinutes: true },
    });
    expect(items).toEqual(
      expect.arrayContaining([
        { name: first!.name, practiceMinutes: 7 },
        { name: second!.name, practiceMinutes: null },
      ]),
    );
  });

  it("creates a tag with its first drill's spelling", async () => {
    const user = await createUser('player@example.com');
    const [first, second] = DRILLS;
    await seedDrills(user.id, [
      { ...first!, tags: ['Sweep Picking'] },
      { ...second!, tags: ['sweep picking'] },
    ]);

    const tags = await prisma.tag.findMany({ where: { userId: user.id } });
    expect(tags.map((tag) => tag.name)).toEqual(['Sweep Picking']);
  });

  it('matches names whatever the Unicode form of an accent', async () => {
    const user = await createUser('player@example.com');
    const etude = STARTER_ITEMS.find((item) => item.name.includes('é'))!;
    await prisma.practiceItem.create({
      data: { name: etude.name.normalize('NFD'), userId: user.id },
    });

    const result = await seedDrills(user.id, [etude]);

    expect(result).toEqual({ added: [], skipped: [etude.name] });
  });

  it('treats a recapitalised item as already there', async () => {
    const user = await createUser('player@example.com');
    const [first, ...rest] = DRILLS;
    await prisma.practiceItem.create({
      data: { name: ` ${first!.name.toUpperCase()} `, userId: user.id },
    });

    const result = await seedDrills(user.id, DRILLS);

    expect(result).toEqual({ added: rest.map((d) => d.name), skipped: [first!.name] });
  });

  it('adds nothing when run again', async () => {
    const user = await createUser('player@example.com');
    await seedDrills(user.id, DRILLS);
    const again = await seedDrills(user.id, DRILLS);

    expect(again).toEqual({ added: [], skipped: DRILLS.map((d) => d.name) });
    expect(await prisma.practiceItem.count({ where: { userId: user.id } })).toBe(DRILLS.length);
  });

  it('adds only new drills and leaves existing items as they are', async () => {
    const user = await createUser('player@example.com');
    const [first, ...rest] = DRILLS;
    await prisma.practiceItem.create({
      data: { name: first!.name, description: 'My notes', userId: user.id },
    });

    const result = await seedDrills(user.id, DRILLS);

    expect(result).toEqual({ added: rest.map((d) => d.name), skipped: [first!.name] });
    const kept = await prisma.practiceItem.findFirstOrThrow({
      where: { userId: user.id, name: first!.name },
    });
    expect(kept).toMatchObject({ description: 'My notes', tab: '', hasTab: false });
  });

  it("doesn't count or change another user's items", async () => {
    const other = await createUser('other@example.com');
    await seedDrills(other.id, DRILLS.slice(0, 1));
    const user = await createUser('player@example.com');

    const result = await seedDrills(user.id, DRILLS);

    expect(result.added).toHaveLength(DRILLS.length);
    expect(await prisma.practiceItem.count({ where: { userId: other.id } })).toBe(1);
  });

  it('refuses a drill the API would refuse, writing nothing', async () => {
    const user = await createUser('player@example.com');
    const bad = { ...DRILLS[0]!, name: '' };

    await expect(seedDrills(user.id, [DRILLS[1]!, bad])).rejects.toThrow(
      'Drill 2 ("") is invalid: name: Enter a name',
    );
    expect(await prisma.practiceItem.count({ where: { userId: user.id } })).toBe(0);
  });
});
