// Adds the starter drills and solos (src/drills/) to an account. Rerunning
// adds only items whose name (ignoring case) the account doesn't have, and
// never changes existing items, but a seeded item you deleted or renamed
// counts as missing and is added again.
// Run from the repo root: npm run seed:drills -- you@example.com
import { createInterface } from 'node:readline/promises';
import { prisma } from '../db.js';
import { STARTER_ITEMS } from '../drills/solos.js';
import { seedDrills } from '../drills/seed.js';

async function askEmail() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question('Email: ');
  } finally {
    rl.close();
  }
}

try {
  const email = (process.argv[2] ?? (await askEmail())).trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) throw new Error(`No account for ${email}. Sign up first.`);

  const { added, skipped } = await seedDrills(user.id, STARTER_ITEMS);
  for (const name of added) console.log(`  + ${name}`);
  console.log(`Added ${added.length} items to ${email} (${skipped.length} already there).`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
