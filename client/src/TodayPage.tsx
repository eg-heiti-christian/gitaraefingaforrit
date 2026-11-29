import { useState } from 'react';
import { DAYS, type ItemResponse } from '@practice/shared';
import BpmPanel from './BpmPanel';
import { useCompletions, useSetDone } from './completions';
import PracticeTimer from './PracticeTimer';
import { formatPracticeTime, usePracticeTime } from './practiceTime';
import { useRoutine, useToday } from './routine';
import TabPanel from './TabPanel';

const longDate = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' });

/** Today's routine items, in order, to tick off and log tempo for. */
export default function TodayPage({ userId }: { userId: string }) {
  const { day, date } = useToday();
  const routine = useRoutine(userId);
  const completions = useCompletions(userId, date);
  const setDone = useSetDone(userId, date);
  const practiceTime = usePracticeTime(userId, date);
  // The item whose timer last started; starting another pauses it.
  const [timingItemId, setTimingItemId] = useState<string | null>(null);

  const items = routine.data?.[day]?.items ?? [];
  const secondsByItem = new Map(
    practiceTime.data?.items.map((entry) => [entry.itemId, entry.seconds]),
  );
  // Only today's routine items count towards the day's total.
  const totalSeconds = items.reduce((sum, item) => sum + (secondsByItem.get(item.id) ?? 0), 0);
  const doneIds = new Set(completions.data?.itemIds);
  const doneCount = items.filter((item) => doneIds.has(item.id)).length;
  // Noon, so the formatted date can't slip a day in any timezone.
  const heading = `${DAYS[day]}, ${longDate.format(new Date(`${date}T12:00:00`))}`;

  return (
    <section className="mt-8 rounded-xl bg-zinc-800 p-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">{heading}</h2>
        {items.length > 0 && completions.data && (
          <p className="text-sm text-zinc-400 tabular-nums" aria-live="polite">
            {doneCount === items.length ? 'All done!' : `${doneCount} of ${items.length} done`}
          </p>
        )}
      </div>
      {totalSeconds > 0 && (
        <p className="mt-1 text-sm text-zinc-400 tabular-nums">
          {formatPracticeTime(totalSeconds)} practised today
        </p>
      )}

      {items.length > 0 && completions.data && (
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-700"
          role="progressbar"
          aria-label="Today's progress"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={doneCount}
        >
          <div
            className="h-full rounded-full bg-emerald-500 transition-[width]"
            style={{ width: `${(doneCount / items.length) * 100}%` }}
          />
        </div>
      )}

      {(routine.isPending || completions.isPending) && (
        <p className="mt-4 text-zinc-400">Loading…</p>
      )}
      {routine.isError && (
        <p className="mt-4 text-red-400">Could not load your routine: {routine.error.message}</p>
      )}
      {completions.isError && (
        <p className="mt-4 text-red-400">
          Could not load today's progress: {completions.error.message}
        </p>
      )}
      {routine.data && items.length === 0 && (
        <p className="mt-4 text-zinc-400">
          Nothing scheduled today. Plan your week on the Routine tab.
        </p>
      )}
      {setDone.isError && (
        <p role="alert" className="mt-4 text-sm text-red-400">
          Could not save: {setDone.error.message}
        </p>
      )}

      {completions.data && items.length > 0 && (
        <ol className="mt-4 divide-y divide-zinc-700">
          {items.map((item) => (
            <TodayItem
              key={item.id}
              userId={userId}
              date={date}
              item={item}
              done={doneIds.has(item.id)}
              onDoneChange={(done) => setDone.mutate({ itemId: item.id, done })}
              savedSeconds={secondsByItem.get(item.id) ?? 0}
              timing={timingItemId === item.id}
              onTimerStart={() => setTimingItemId(item.id)}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

type TodayItemProps = {
  userId: string;
  date: string;
  item: ItemResponse;
  done: boolean;
  onDoneChange: (done: boolean) => void;
  savedSeconds: number;
  timing: boolean;
  onTimerStart: () => void;
};

function TodayItem({
  userId,
  date,
  item,
  done,
  onDoneChange,
  savedSeconds,
  timing,
  onTimerStart,
}: TodayItemProps) {
  return (
    <li className="py-3">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={done}
          onChange={(event) => onDoneChange(event.target.checked)}
          className="mt-1 size-5 shrink-0 accent-emerald-500"
        />
        <span className="min-w-0">
          <span
            className={`block font-medium wrap-break-word ${done ? 'text-zinc-400 line-through' : ''}`}
          >
            {item.name}
          </span>
          {item.description && (
            <span className="mt-1 block text-sm wrap-break-word text-zinc-400">
              {item.description}
            </span>
          )}
        </span>
      </label>
      <PracticeTimer
        userId={userId}
        date={date}
        item={item}
        savedSeconds={savedSeconds}
        active={timing}
        onStart={onTimerStart}
      />
      <BpmPanel userId={userId} item={item} logDate={date} />
      <TabPanel userId={userId} item={item} />
    </li>
  );
}
