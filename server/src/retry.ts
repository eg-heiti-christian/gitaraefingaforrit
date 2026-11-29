import { Prisma } from './generated/prisma/client.js';

// Errors from a write racing another one, which a fresh attempt resolves:
// a unique key taken by a concurrent insert (P2002), a row deleted after it
// was checked (P2003), or a write conflict or deadlock (P2034).
const RETRYABLE = new Set(['P2002', 'P2003', 'P2034']);
export const MAX_ATTEMPTS = 3;

/**
 * Runs a transaction again, up to MAX_ATTEMPTS times, if it lost a race.
 * `alsoRetry` adds codes that mean a lost race for this caller only.
 */
export async function withRetry<T>(
  run: () => Promise<T>,
  alsoRetry: readonly string[] = [],
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (RETRYABLE.has(error.code) || alsoRetry.includes(error.code));
      if (!retryable || attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}
