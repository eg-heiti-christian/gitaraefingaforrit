import { describe, expect, it, vi } from 'vitest';
import { Prisma } from './generated/prisma/client.js';
import { MAX_ATTEMPTS, withRetry } from './retry.js';

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('race', { code, clientVersion: 'test' });

describe('withRetry', () => {
  it.each(['P2002', 'P2003', 'P2034'])('runs again after %s', async (code) => {
    const run = vi.fn().mockRejectedValueOnce(prismaError(code)).mockResolvedValue('done');
    await expect(withRetry(run)).resolves.toBe('done');
    expect(run).toHaveBeenCalledTimes(2);
  });

  it(`gives up after ${MAX_ATTEMPTS} attempts`, async () => {
    const error = prismaError('P2002');
    const run = vi.fn().mockRejectedValue(error);
    await expect(withRetry(run)).rejects.toBe(error);
    expect(run).toHaveBeenCalledTimes(MAX_ATTEMPTS);
  });

  it('runs again after a code the caller adds', async () => {
    const run = vi.fn().mockRejectedValueOnce(prismaError('P2025')).mockResolvedValue('done');
    await expect(withRetry(run, ['P2025'])).resolves.toBe('done');
    expect(run).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['another Prisma error', prismaError('P2025')],
    ['a non-Prisma error', new Error('boom')],
  ])('does not retry %s', async (_label, error) => {
    const run = vi.fn().mockRejectedValue(error);
    await expect(withRetry(run)).rejects.toBe(error);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
