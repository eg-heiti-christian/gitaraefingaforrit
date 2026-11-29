import { useState } from 'react';
import {
  BPM_RESULTS,
  bpmLogRequestSchema,
  MAX_BPM,
  MIN_BPM,
  type BpmResult,
  type ItemResponse,
} from '@practice/shared';
import BpmHistory from './BpmHistory';
import { bpmSummary, describeSuggestion, RESULT_LABELS, tracksBpm, useLogBpm } from './bpm';

const RESULT_BUTTON_CLASSES: Record<BpmResult, string> = {
  clean: 'bg-emerald-700 hover:bg-emerald-600',
  shaky: 'bg-amber-700 hover:bg-amber-600',
  struggled: 'bg-red-800 hover:bg-red-700',
};

type BpmPanelProps = {
  userId: string;
  item: ItemResponse;
  /** The local date a logged session also marks the item done on, if any. */
  logDate?: string;
};

/** An item's tempo: current and target, the suggested next tempo, logging, and history. */
export default function BpmPanel({ userId, item, logDate }: BpmPanelProps) {
  const [showHistory, setShowHistory] = useState(false);
  if (!tracksBpm(item)) return null;

  const summary = bpmSummary(item);
  const suggestion = describeSuggestion(item);

  return (
    <div className="mt-3 space-y-3 rounded-lg bg-zinc-900/60 p-3 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium tabular-nums">{summary}</p>
        <button
          onClick={() => setShowHistory((shown) => !shown)}
          aria-expanded={showHistory}
          className="text-emerald-400 hover:underline"
        >
          {showHistory ? 'Hide history' : 'History'}
        </button>
      </div>

      {suggestion && item.suggestion ? (
        <div>
          <p className="font-medium text-zinc-100">{suggestion.title}</p>
          <p className="text-zinc-400">{suggestion.detail}</p>
          <p className="mt-1 text-zinc-400">
            Warm-up burst: a few bars at{' '}
            <span className="text-zinc-200 tabular-nums">{item.suggestion.burstBpm}</span>, then
            settle at <span className="text-zinc-200 tabular-nums">{item.suggestion.bpm}</span>.
          </p>
        </div>
      ) : (
        <p className="text-zinc-400">
          Log your first session. Start well below the target, at a tempo you can play cleanly.
        </p>
      )}

      <LogSessionForm item={item} logDate={logDate} />

      {showHistory && <BpmHistory userId={userId} item={item} />}
    </div>
  );
}

function LogSessionForm({ item, logDate }: { item: ItemResponse; logDate?: string }) {
  const logBpm = useLogBpm(item.id, logDate);
  // Follows the suggestion until the user types; reset after each log so it
  // picks up the next suggestion.
  const [typed, setTyped] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const suggested = item.suggestion?.bpm ?? item.currentBpm;
  const value = typed ?? suggested?.toString() ?? '';

  function submit(result: BpmResult) {
    const parsed = bpmLogRequestSchema.safeParse({
      bpm: value.trim() === '' ? undefined : Number(value),
      result,
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid BPM');
      return;
    }
    setValidationError(null);
    logBpm.mutate(parsed.data, { onSuccess: () => setTyped(null) });
  }

  const error = validationError ?? (logBpm.isError ? logBpm.error.message : null);
  const inputId = `log-bpm-${item.id}`;

  return (
    <div>
      <label htmlFor={inputId} className="text-zinc-400">
        Log a session: how did it go?
      </label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={MIN_BPM}
          max={MAX_BPM}
          step={1}
          value={value}
          onChange={(e) => setTyped(e.target.value)}
          aria-describedby={`${inputId}-unit`}
          className="w-20 rounded-lg bg-zinc-900 px-2 py-1 tabular-nums outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <span id={`${inputId}-unit`} className="text-zinc-400">
          BPM
        </span>
        {BPM_RESULTS.map((result) => (
          <button
            key={result}
            type="button"
            onClick={() => submit(result)}
            disabled={logBpm.isPending}
            className={`rounded-md px-2.5 py-1 font-medium disabled:opacity-50 ${RESULT_BUTTON_CLASSES[result]}`}
          >
            {RESULT_LABELS[result]}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
