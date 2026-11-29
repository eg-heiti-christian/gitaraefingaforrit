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
// recapitalised still counts as there. NFC makes an "é" typed as e plus a
// combining accent equal to the precomposed one in the drill names.
const nameKey = (name: string) => name.normalize('NFC').trim().toLowerCase();

/** The drill as the API would store it; throws naming the drill if it's invalid. */
function parseDrill(drill: Drill, index: number) {
  const item = itemRequestSchema.safeParse({
    ...drill,
    practiceMinutes: drill.practiceMinutes ?? null,
  });
  const tab = tabRequestSchema.safeParse({ tab: drill.tab });
  if (item.success && tab.success) return { ...item.data, tab: tab.data.tab };

  const issues = [...(item.error?.issues ?? []), ...(tab.error?.issues ?? [])];
  const problems = issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
  throw new Error(`Drill ${index + 1} ("${drill.name}") is invalid: ${problems}`);
}

/**
 * Adds the drills the user doesn't have yet, matched by item name, so running
 * it again adds only drills that are new since the last run. Existing items
 * are never changed, even if the user edited them. Every drill is checked
 * against the same schemas as the API before anything is written.
 */
export async function seedDrills(userId: string, drills: readonly Drill[]): Promise<SeedResult> {
  const parsed = drills.map(parseDrill);
  const keys = parsed.map((drill) => nameKey(drill.name));
  const duplicate = parsed.find((_, i) => keys.indexOf(keys[i]!) !== i);
  if (duplicate) throw new Error(`Two drills are named "${duplicate.name}".`);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.practiceItem.findMany({ where: { userId }, select: { name: true } });
    const have = new Set(existing.map((item) => nameKey(item.name)));
    const missing = parsed.filter((drill) => !have.has(nameKey(drill.name)));

    // Items list newest first, so each drill is stamped a millisecond newer
    // than the one after it: a first seed lists in practice order. Drills
    // added to the list later are newer than everything on a rerun, so they
    // show at the top instead of in place.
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
