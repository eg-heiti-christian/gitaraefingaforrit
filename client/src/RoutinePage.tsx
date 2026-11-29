import { useState } from 'react';
import { DAYS, MAX_ROUTINE_DAY_ITEMS, type ItemResponse } from '@practice/shared';
import { bpmSummary } from './bpm';
import { useItems } from './items';
import { useRoutine, useSetRoutineDay, useTodayIndex } from './routine';

export default function RoutinePage({ userId }: { userId: string }) {
  const routine = useRoutine(userId);
  const items = useItems(userId);
  const today = useTodayIndex();

  if (routine.isPending) return <p className="mt-8 text-zinc-400">Loading…</p>;
  if (routine.isError)
    return (
      <p className="mt-8 text-red-400">Could not load your routine: {routine.error.message}</p>
    );

  const todayItems = routine.data[today]?.items ?? [];

  return (
    <>
      <section className="mt-8 rounded-xl bg-zinc-800 p-4 lg:max-w-md">
        <h2 className="text-lg font-semibold">Today · {DAYS[today]}</h2>
        {todayItems.length === 0 ? (
          <p className="mt-2 text-zinc-400">Nothing scheduled today.</p>
        ) : (
          <ol className="mt-2 list-inside list-decimal space-y-1">
            {todayItems.map((item) => (
              <li key={item.id} className="wrap-break-word">
                {item.name}
                <BpmLine item={item} />
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Week</h2>
        {items.isPending && <p className="mt-2 text-zinc-400">Loading your items…</p>}
        {items.isError && (
          <p className="mt-2 text-red-400">Could not load your items: {items.error.message}</p>
        )}
        {items.data?.length === 0 && (
          <p className="mt-2 text-zinc-400">Add practice items first, then plan them here.</p>
        )}
        <div className="mt-4 grid gap-4 lg:grid-cols-7 lg:gap-2">
          {routine.data.map(({ day, items: dayItems }) => (
            <DayCard
              key={day}
              userId={userId}
              day={day}
              dayItems={dayItems}
              allItems={items.data ?? []}
              isToday={day === today}
            />
          ))}
        </div>
      </section>
    </>
  );
}

function DayCard({
  userId,
  day,
  dayItems,
  allItems,
  isToday,
}: {
  userId: string;
  day: number;
  dayItems: ItemResponse[];
  allItems: ItemResponse[];
  isToday: boolean;
}) {
  const setDay = useSetRoutineDay(userId, day);
  const [selected, setSelected] = useState('');
  const dayName = DAYS[day];

  const onDay = new Set(dayItems.map((item) => item.id));
  const available = allItems.filter((item) => !onDay.has(item.id));
  const selectedItem = available.find((item) => item.id === selected);
  const isFull = dayItems.length >= MAX_ROUTINE_DAY_ITEMS;

  // Each change works on the latest cached list, found by id, so a click that
  // lands before the re-render still builds on the previous one.
  function move(id: string, by: -1 | 1) {
    void setDay.change((items) => {
      const index = items.findIndex((item) => item.id === id);
      const to = index + by;
      if (index === -1 || to < 0 || to >= items.length) return items;
      const next = [...items];
      const [item] = next.splice(index, 1);
      if (!item) return items;
      next.splice(to, 0, item);
      return next;
    });
  }

  function remove(id: string) {
    void setDay.change((items) => items.filter((item) => item.id !== id));
  }

  function add(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedItem) return;
    void setDay.change((items) =>
      items.some((item) => item.id === selectedItem.id) || items.length >= MAX_ROUTINE_DAY_ITEMS
        ? items
        : [...items, selectedItem],
    );
    setSelected('');
  }

  return (
    <div
      className={`min-w-0 rounded-xl bg-zinc-800 p-3 ${isToday ? 'ring-2 ring-emerald-500' : ''}`}
    >
      <h3 className="font-semibold">{dayName}</h3>

      {dayItems.length === 0 ? (
        <p className="mt-2 text-sm text-zinc-500">Rest day</p>
      ) : (
        <ol className="mt-2 space-y-1">
          {dayItems.map((item, index) => (
            <li key={item.id} className="flex items-start justify-between gap-1 text-sm">
              <span className="min-w-0 wrap-break-word">
                {item.name}
                <BpmLine item={item} />
              </span>
              <span className="flex shrink-0">
                <IconButton
                  label={`Move ${item.name} up on ${dayName}`}
                  disabled={index === 0}
                  onClick={() => move(item.id, -1)}
                >
                  ↑
                </IconButton>
                <IconButton
                  label={`Move ${item.name} down on ${dayName}`}
                  disabled={index === dayItems.length - 1}
                  onClick={() => move(item.id, 1)}
                >
                  ↓
                </IconButton>
                <IconButton
                  label={`Remove ${item.name} from ${dayName}`}
                  onClick={() => remove(item.id)}
                  className="text-red-400"
                >
                  ✕
                </IconButton>
              </span>
            </li>
          ))}
        </ol>
      )}

      {available.length > 0 && !isFull && (
        <form onSubmit={add} className="mt-3 flex gap-1 lg:flex-col">
          <select
            value={selectedItem ? selected : ''}
            onChange={(event) => setSelected(event.target.value)}
            aria-label={`Item to add on ${dayName}`}
            className="min-w-0 flex-1 rounded-md bg-zinc-900 px-2 py-1 text-sm"
          >
            <option value="">Choose an item…</option>
            {available.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!selectedItem}
            className="rounded-md bg-emerald-600 px-2 py-1 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50"
          >
            Add
          </button>
        </form>
      )}

      {setDay.error && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          Your last change wasn&apos;t saved ({setDay.error.message}). The list is reloaded from
          what&apos;s saved.
        </p>
      )}
    </div>
  );
}

function IconButton({
  label,
  className = 'text-zinc-400',
  ...props
}: {
  label: string;
  className?: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`rounded px-1 hover:bg-zinc-700 disabled:opacity-30 disabled:hover:bg-transparent ${className}`}
      {...props}
    />
  );
}

/** "120 / 160 BPM · next 125", or nothing for an item without a tempo. */
function BpmLine({ item }: { item: ItemResponse }) {
  const summary = bpmSummary(item);
  if (!summary) return null;
  const next =
    item.suggestion && item.suggestion.bpm !== item.currentBpm ? item.suggestion.bpm : null;
  return (
    <span className="block text-xs text-zinc-400 tabular-nums">
      {summary}
      {next !== null && ` · next ${next}`}
    </span>
  );
}
