// Types and request schemas shared between client and server.

import { z } from 'zod';

export interface HealthResponse {
  status: 'ok' | 'error';
  database: 'connected' | 'unreachable';
  timestamp: string;
}

// Auth. The /api/auth/* endpoints belong to Better Auth; these schemas mirror
// its email + password limits so the forms can check input before sending.

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 200;

// Trimmed and lowercased before validating, as Better Auth stores emails lowercased.
const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

export const loginRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const signupRequestSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100, 'Name must be at most 100 characters'),
  email: emailSchema,
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
    .max(MAX_PASSWORD_LENGTH, `Password must be at most ${MAX_PASSWORD_LENGTH} characters`),
});
export type SignupRequest = z.infer<typeof signupRequestSchema>;

/** The logged-in user, as the app sees it. */
export interface UserResponse {
  id: string;
  email: string;
  name: string;
}

// Calendar dates, as YYYY-MM-DD in the user's local time.

/** A real calendar date in YYYY-MM-DD form. */
export const localDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Dates are YYYY-MM-DD')
  .refine(
    (date) => {
      const parsed = new Date(`${date}T00:00:00Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
    },
    { message: 'Not a calendar date' },
  );

/** The date in the browser's (or server's) local time, as YYYY-MM-DD. */
export function toLocalDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// BPM. Each practice session is logged with a tempo and how it went; the
// item's current BPM is its newest log, and suggestNextBpm proposes the next.

export const MIN_BPM = 20;
export const MAX_BPM = 400;
export const MAX_BPM_STEP = 20;
export const DEFAULT_BPM_STEP = 5;

export const BPM_RESULTS = ['clean', 'shaky', 'struggled'] as const;
export type BpmResult = (typeof BPM_RESULTS)[number];

const bpmSchema = z
  .number('Enter a BPM')
  .int('BPM must be a whole number')
  .min(MIN_BPM, `BPM must be at least ${MIN_BPM}`)
  .max(MAX_BPM, `BPM must be at most ${MAX_BPM}`);

export const bpmLogRequestSchema = z.object({
  bpm: bpmSchema,
  result: z.enum(BPM_RESULTS, 'Rate the session: clean, shaky or struggled'),
  /** When set, the item is also marked done on this local date. */
  date: localDateSchema.optional(),
});
export type BpmLogRequest = z.infer<typeof bpmLogRequestSchema>;

export interface BpmLogResponse {
  id: string;
  bpm: number;
  result: BpmResult;
  /** ISO 8601. */
  loggedAt: string;
}

export interface BpmSuggestion {
  bpm: number;
  /**
   * up: two clean sessions in a row, so one step faster.
   * hold: clean once or shaky, so the same tempo again.
   * down: struggled, so one step slower.
   * back-to-clean: struggled twice in a row, so back to the last clean tempo
   *   (or a step down, if that's slower).
   * at-target: clean twice at the target already.
   */
  reason: 'up' | 'hold' | 'down' | 'back-to-clean' | 'at-target';
  /** A short overshoot (+10%) to try before settling at `bpm`. */
  burstBpm: number;
}

/** How many of the newest logs suggestNextBpm looks at. */
export const SUGGESTION_LOG_COUNT = 10;

const clampBpm = (bpm: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, bpm));

/**
 * The tempo to practise at next, from the newest logs first. Raise the tempo
 * only after it's clean twice, in smaller steps near the target and never past
 * it; hold when shaky; back off when struggling.
 *
 * Callers pass the newest SUGGESTION_LOG_COUNT logs, so "back to the last
 * clean tempo" only looks that far back. With no clean session in that window
 * it drops two steps instead, which suits a tempo that hasn't been clean in a
 * while anyway.
 */
export function suggestNextBpm(
  logs: readonly { bpm: number; result: string }[],
  targetBpm: number | null,
  bpmStep: number,
): BpmSuggestion | null {
  const [last, prev] = logs;
  if (!last) return null;

  const nearTarget = targetBpm !== null && last.bpm >= targetBpm * 0.9;
  const step = nearTarget ? Math.max(1, Math.round(bpmStep / 2)) : bpmStep;

  let bpm: number;
  let reason: BpmSuggestion['reason'];
  if (last.result === 'clean' && prev?.result === 'clean' && prev.bpm >= last.bpm) {
    if (targetBpm !== null && last.bpm >= targetBpm) {
      bpm = last.bpm;
      reason = 'at-target';
    } else {
      bpm = targetBpm === null ? last.bpm + step : Math.min(last.bpm + step, targetBpm);
      reason = 'up';
    }
  } else if (last.result === 'struggled' && prev?.result === 'struggled') {
    // Never less of a drop than a single struggle gives.
    const clean = logs.find((log) => log.result === 'clean' && log.bpm < last.bpm);
    bpm = clean ? Math.min(clean.bpm, last.bpm - step) : last.bpm - 2 * step;
    reason = 'back-to-clean';
  } else if (last.result === 'struggled') {
    bpm = last.bpm - step;
    reason = 'down';
  } else {
    bpm = last.bpm;
    reason = 'hold';
  }

  bpm = clampBpm(bpm);
  return { bpm, reason, burstBpm: clampBpm(Math.round(bpm * 1.1)) };
}

// Practice items.

export const MAX_ITEM_NAME_LENGTH = 100;
export const MAX_ITEM_DESCRIPTION_LENGTH = 280;
export const MAX_PRACTICE_MINUTES = 120;

// Postgres text can't hold NUL characters, so they're refused up front.
const NO_NUL = /^[^\0]*$/;

// Tags. They match ignoring case, and an item's tags are shown with the
// spelling first typed for each.

export const MAX_TAG_LENGTH = 30;
export const MAX_ITEM_TAGS = 10;

/** What two tags must share to be the same tag: case and spacing don't count. */
export function tagKey(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** The order tags are listed in, the same on server and client. */
export function compareTagKeys(a: string, b: string): number {
  return a.localeCompare(b, 'en');
}

// Commas are refused because the item form splits its tag field on them.
const tagSchema = z
  .string('Tags are text')
  .transform((tag) => tag.normalize('NFC').trim().replace(/\s+/g, ' '))
  .pipe(
    z
      .string()
      .min(1, 'Tags cannot be empty')
      .max(MAX_TAG_LENGTH, `Tags must be at most ${MAX_TAG_LENGTH} characters`)
      .regex(/^[^,]*$/, 'Tags cannot contain commas')
      .regex(NO_NUL, 'Tag contains an invalid character'),
  );

// The most tags a request may send, repeats included.
const MAX_RAW_TAGS = MAX_ITEM_TAGS * 5;
const TOO_MANY_TAGS = `An item can have at most ${MAX_ITEM_TAGS} tags`;

/** The tags without repeats in another case, keeping each one's first spelling. */
export function dropRepeatedTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  return tags.filter((tag) => {
    const key = tagKey(tag);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Every key is required, so an update that leaves one out can't silently erase
// it; send '' for no description and [] for no tags.
export const itemRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name')
    .max(MAX_ITEM_NAME_LENGTH, `Name must be at most ${MAX_ITEM_NAME_LENGTH} characters`)
    .regex(NO_NUL, 'Name contains an invalid character'),
  description: z
    .string()
    .trim()
    .max(
      MAX_ITEM_DESCRIPTION_LENGTH,
      `Description must be at most ${MAX_ITEM_DESCRIPTION_LENGTH} characters`,
    )
    .regex(NO_NUL, 'Description contains an invalid character'),
  // null for an item that isn't practised to a tempo.
  targetBpm: bpmSchema.nullable(),
  bpmStep: z
    .number('Enter a BPM step')
    .int('BPM step must be a whole number')
    .min(1, 'BPM step must be at least 1')
    .max(MAX_BPM_STEP, `BPM step must be at most ${MAX_BPM_STEP}`),
  // Planned minutes for the practice timer; null for a stopwatch instead.
  practiceMinutes: z
    .number('Enter the practice minutes')
    .int('Practice minutes must be a whole number')
    .min(1, 'Practice minutes must be at least 1')
    .max(MAX_PRACTICE_MINUTES, `Practice minutes must be at most ${MAX_PRACTICE_MINUTES}`)
    .nullable(),
  // A tag repeated in another case counts once, with its first spelling. The
  // raw list is capped before any tag is parsed, so a huge list is refused
  // cheaply; the limit proper applies once repeats are dropped.
  tags: z
    .array(z.unknown(), 'Send the tags as a list')
    .max(MAX_RAW_TAGS, TOO_MANY_TAGS)
    .pipe(z.array(tagSchema))
    .transform(dropRepeatedTags)
    .pipe(z.array(z.string()).max(MAX_ITEM_TAGS, TOO_MANY_TAGS)),
});
export type ItemRequest = z.infer<typeof itemRequestSchema>;

export interface ItemResponse {
  id: string;
  name: string;
  description: string;
  targetBpm: number | null;
  bpmStep: number;
  /** The newest logged BPM, or null before the first log. */
  currentBpm: number | null;
  suggestion: BpmSuggestion | null;
  /** Whether the item has tab; the text itself comes from /api/items/:id/tab. */
  hasTab: boolean;
  /** Planned minutes for the timer; null when it counts up instead. */
  practiceMinutes: number | null;
  /** Tag names as first spelled, sorted by compareTagKeys on their tagKey. */
  tags: string[];
}

// Tablature, written in alphaTex. Stored as-is: alphaTab reports syntax errors
// in the browser, so a broken tab can still be saved and fixed later.

export const MAX_TAB_LENGTH = 20_000;

// Not trimmed: line breaks and spacing are the user's layout. A tab of only
// whitespace has nothing to show, so it's saved as none.
export const tabRequestSchema = z.object({
  tab: z
    .string('Enter the tab as text')
    .max(MAX_TAB_LENGTH, `Tab must be at most ${MAX_TAB_LENGTH.toLocaleString('en')} characters`)
    .regex(NO_NUL, 'Tab contains an invalid character')
    .transform((tab) => (tab.trim() === '' ? '' : tab)),
});
export type TabRequest = z.input<typeof tabRequestSchema>;

export interface TabResponse {
  /** alphaTex source; '' for none. */
  tab: string;
}

// Weekly routine. Days are numbered 0–6, Monday first.

export const DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const MAX_ROUTINE_DAY_ITEMS = 50;

// Replaces a day's whole list; the order of itemIds is the order of the day.
export const routineDayRequestSchema = z.object({
  itemIds: z
    .array(z.string().min(1).max(100).regex(NO_NUL, 'Invalid item id'))
    .max(MAX_ROUTINE_DAY_ITEMS, `A day can hold at most ${MAX_ROUTINE_DAY_ITEMS} items`)
    .refine((ids) => new Set(ids).size === ids.length, 'An item can only appear once per day'),
});
export type RoutineDayRequest = z.infer<typeof routineDayRequestSchema>;

export interface RoutineDayResponse {
  day: number;
  items: ItemResponse[];
}

/** Always seven days, Monday first. */
export type RoutineResponse = RoutineDayResponse[];

// Today's session. An item is marked done per local date.

export interface DayCompletionsResponse {
  date: string;
  /** The items marked done that day. */
  itemIds: string[];
}

// Practice time. The timer adds the seconds practised to an item's total for
// the local date; adding (not setting) means two tabs can't overwrite each other.

export const MAX_PRACTICE_SECONDS_PER_ADD = 4 * 60 * 60;

export const practiceTimeAddSchema = z.object({
  seconds: z
    .number('Send the seconds practised')
    .int('Seconds must be a whole number')
    .min(1, 'Seconds must be at least 1')
    .max(MAX_PRACTICE_SECONDS_PER_ADD, `At most ${MAX_PRACTICE_SECONDS_PER_ADD} seconds at a time`),
});
export type PracticeTimeAddRequest = z.infer<typeof practiceTimeAddSchema>;

/** An item's total seconds practised on a date. */
export interface PracticeTimeResponse {
  itemId: string;
  seconds: number;
}

export interface DayPracticeTimeResponse {
  date: string;
  items: PracticeTimeResponse[];
}

export interface ErrorResponse {
  error: string;
}
