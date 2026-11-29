import { itemRequestSchema, tabRequestSchema } from '@practice/shared';
import { prisma } from '../db.js';
import type { Drill } from './drills.js';

export interface SeedResult {
  /** Names of the drills created. */
  added: string[];
  /** Names already on the account, left as they are. */
  skipped: string[];
}

/**
 * Adds the drills the user doesn't have yet, matched by item name, so running
 * it again adds only drills that are new since the last run. Existing items
 * are never changed, even if the user edited them. Every drill is checked
 * against the same schemas as the API before anything is written.
 */
export async function seedDrills(userId: string, drills: readonly Drill[]): Promise<SeedResult> {
  const parsed = drills.map((drill) => ({
    ...itemRequestSchema.parse(drill),
    tab: tabRequestSchema.parse({ tab: drill.tab }).tab,
  }));
  const names = parsed.map((drill) => drill.name);
  const duplicate = names.find((name, i) => names.indexOf(name) !== i);
  if (duplicate) throw new Error(`Two drills are named "${duplicate}".`);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.practiceItem.findMany({
      where: { userId, name: { in: names } },
      select: { name: true },
    });
    const have = new Set(existing.map((item) => item.name));
    const missing = parsed.filter((drill) => !have.has(drill.name));

    // One at a time, in list order, so createdAt keeps the practice order.
    for (const drill of missing) {
      await tx.practiceItem.create({
        data: { ...drill, hasTab: drill.tab !== '', userId },
      });
    }
    return {
      added: missing.map((drill) => drill.name),
      skipped: names.filter((name) => have.has(name)),
    };
  });
}
