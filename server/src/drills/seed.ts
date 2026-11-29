import { itemRequestSchema, tabRequestSchema } from '@practice/shared';
import { prisma } from '../db.js';
import type { Drill } from './drills.js';

export interface SeedResult {
  /** Names of the drills created. */
  added: string[];
  /** Drills the account already has an item for, left as they are. */
  skipped: string[];
}

// Names match ignoring case and surrounding space, so an item the user only
// recapitalised still counts as there.
const nameKey = (name: string) => name.trim().toLowerCase();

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
  const keys = parsed.map((drill) => nameKey(drill.name));
  const duplicate = parsed.find((_, i) => keys.indexOf(keys[i]!) !== i);
  if (duplicate) throw new Error(`Two drills are named "${duplicate.name}".`);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.practiceItem.findMany({ where: { userId }, select: { name: true } });
    const have = new Set(existing.map((item) => nameKey(item.name)));
    const missing = parsed.filter((drill) => !have.has(nameKey(drill.name)));

    // Items list newest first, so each drill is stamped a millisecond newer
    // than the one after it: the list then reads in practice order.
    const now = Date.now();
    await tx.practiceItem.createMany({
      data: missing.map((drill, i) => ({
        ...drill,
        hasTab: drill.tab !== '',
        userId,
        createdAt: new Date(now - i),
      })),
    });
    return {
      added: missing.map((drill) => drill.name),
      skipped: parsed.filter((drill) => have.has(nameKey(drill.name))).map((drill) => drill.name),
    };
  });
}
