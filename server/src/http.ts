import type { Response } from 'express';
import type { ErrorResponse } from '@practice/shared';

/** The parts of a zod schema that parseBody uses. */
interface BodySchema<T> {
  safeParse(
    body: unknown,
  ): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
}

/** The validated request body, or null after answering 400. */
export function parseBody<T>(schema: BodySchema<T>, body: unknown, res: Response): T | null {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  sendError(res, 400, parsed.error.issues[0]?.message ?? 'Invalid request');
  return null;
}

export function sendNotFound(res: Response, error: string) {
  sendError(res, 404, error);
}

function sendError(res: Response, status: number, error: string) {
  const body: ErrorResponse = { error };
  res.status(status).json(body);
}
