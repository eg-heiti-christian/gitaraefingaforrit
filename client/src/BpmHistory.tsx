import { useState, type PointerEvent } from 'react';
import type { BpmLogResponse, BpmResult, ItemResponse } from '@practice/shared';
import { RESULT_LABELS, useBpmLog, useDeleteBpmLog } from './bpm';

// Status colors (good / warning / critical) for the session ratings, each
// paired with its own marker shape and a text label, so color never carries
// the rating alone.
const RESULT_COLORS: Record<BpmResult, string> = {
  clean: '#0aac23',
  shaky: '#fbb315',
  struggled: '#dc3c3d',
};
const SURFACE = '#18181b'; // the panel behind the chart (zinc-900), for marker rings
const LINE = '#a1a1aa'; // zinc-400: the series line stays neutral; markers carry the rating
const GRID = '#3f3f46'; // zinc-700
const AXIS_TEXT = '#a1a1aa';

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export default function BpmHistory({ userId, item }: { userId: string; item: ItemResponse }) {
  const log = useBpmLog(userId, item.id);

  if (log.isPending) return <p className="text-zinc-400">Loading history…</p>;
  if (log.isError)
    return <p className="text-red-400">Could not load the history: {log.error.message}</p>;
  if (log.data.length === 0) return <p className="text-zinc-400">No sessions logged yet.</p>;

  return (
    <div className="space-y-3">
      <BpmChart logs={log.data} targetBpm={item.targetBpm} />
      <Legend />
      <LogList itemId={item.id} logs={log.data} />
    </div>
  );
}

// Chart geometry, in viewBox units (close to CSS pixels at the panel's width).
const W = 400;
const H = 180;
const PAD = { top: 14, right: 12, bottom: 24, left: 34 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

/** Round tick values covering [min, max] in at most four intervals. */
function yTicks(min: number, max: number): number[] {
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => (max - min) / s <= 4) ?? 100;
  let lo = Math.floor(min / step) * step;
  let hi = Math.ceil(max / step) * step;
  if (lo === hi) {
    lo -= step;
    hi += step;
  }
  const ticks = [];
  for (let tick = lo; tick <= hi; tick += step) ticks.push(tick);
  return ticks;
}

/** BPM per session, oldest on the left, evenly spaced, with the target as a dashed line. */
function BpmChart({ logs, targetBpm }: { logs: BpmLogResponse[]; targetBpm: number | null }) {
  const [hovered, setHovered] = useState<number | null>(null);

  const bpms = logs.map((log) => log.bpm);
  const ticks = yTicks(
    Math.min(...bpms, targetBpm ?? Infinity),
    Math.max(...bpms, targetBpm ?? -Infinity),
  );
  const yMin = ticks[0] ?? 0;
  const yMax = ticks[ticks.length - 1] ?? 1;
  const x = (index: number) =>
    PAD.left + (logs.length === 1 ? PLOT_W / 2 : (index / (logs.length - 1)) * PLOT_W);
  const y = (bpm: number) => PAD.top + PLOT_H - ((bpm - yMin) / (yMax - yMin)) * PLOT_H;

  const points = logs.map((log, index) => ({ log, cx: x(index), cy: y(log.bpm) }));
  const path = points.map(({ cx, cy }, i) => `${i === 0 ? 'M' : 'L'}${cx},${cy}`).join(' ');

  // The crosshair snaps to the session nearest the pointer's x.
  function handlePointerMove(event: PointerEvent<SVGRectElement>) {
    const rect = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (!rect) return;
    const px = ((event.clientX - rect.left) / rect.width) * W;
    let nearest = 0;
    points.forEach(({ cx }, index) => {
      if (Math.abs(cx - px) < Math.abs((points[nearest]?.cx ?? 0) - px)) nearest = index;
    });
    setHovered(nearest);
  }

  const first = logs[0];
  const last = logs[logs.length - 1];
  const active = hovered === null ? null : points[hovered];
  const summary =
    `BPM history: ${logs.length} session${logs.length === 1 ? '' : 's'}, ` +
    `from ${first?.bpm} to ${last?.bpm} BPM` +
    (targetBpm === null ? '' : `, target ${targetBpm} BPM`);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={summary}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke={GRID}
              strokeWidth={1}
            />
            <text
              x={PAD.left - 6}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize={11}
              fill={AXIS_TEXT}
              className="tabular-nums"
            >
              {tick}
            </text>
          </g>
        ))}

        {first && (
          <text x={PAD.left} y={H - 6} fontSize={11} fill={AXIS_TEXT}>
            {dateFormat.format(new Date(first.loggedAt))}
          </text>
        )}
        {last && logs.length > 1 && (
          <text x={W - PAD.right} y={H - 6} fontSize={11} fill={AXIS_TEXT} textAnchor="end">
            {dateFormat.format(new Date(last.loggedAt))}
          </text>
        )}

        {targetBpm !== null && (
          <g>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(targetBpm)}
              y2={y(targetBpm)}
              stroke="#d4d4d8"
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            <text
              x={W - PAD.right}
              y={y(targetBpm) - 5}
              textAnchor="end"
              fontSize={11}
              fill="#d4d4d8"
            >
              Target {targetBpm}
            </text>
          </g>
        )}

        {active && (
          <line
            x1={active.cx}
            x2={active.cx}
            y1={PAD.top}
            y2={PAD.top + PLOT_H}
            stroke="#71717a"
            strokeWidth={1}
          />
        )}

        <path d={path} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" />

        {points.map(({ log, cx, cy }, index) => (
          <Marker
            key={log.id}
            result={log.result}
            cx={cx}
            cy={cy}
            size={index === hovered ? 6 : 4.5}
          />
        ))}

        {/* The hover layer: the whole plot is the hit target. */}
        <rect
          x={PAD.left - 8}
          y={0}
          width={PLOT_W + 16}
          height={H}
          fill="transparent"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHovered(null)}
        />
      </svg>

      {active && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md bg-zinc-700 px-2 py-1 text-xs whitespace-nowrap shadow-lg"
          style={{ left: `${(Math.min(Math.max(active.cx, 70), W - 70) / W) * 100}%` }}
        >
          <p className="text-sm font-semibold text-zinc-50 tabular-nums">{active.log.bpm} BPM</p>
          <p className="text-zinc-300">
            {RESULT_LABELS[active.log.result]} ·{' '}
            {dateTimeFormat.format(new Date(active.log.loggedAt))}
          </p>
        </div>
      )}
    </div>
  );
}

/** Circle for clean, square for shaky, triangle for struggled. */
function Marker({
  result,
  cx,
  cy,
  size,
}: {
  result: BpmResult;
  cx: number;
  cy: number;
  size: number;
}) {
  const common = { fill: RESULT_COLORS[result], stroke: SURFACE, strokeWidth: 2 };
  if (result === 'clean') return <circle cx={cx} cy={cy} r={size} {...common} />;
  if (result === 'shaky')
    return (
      <rect x={cx - size} y={cy - size} width={size * 2} height={size * 2} rx={1.5} {...common} />
    );
  const h = size * 1.15;
  return (
    <polygon
      points={`${cx},${cy + h} ${cx - h * 1.1},${cy - h * 0.8} ${cx + h * 1.1},${cy - h * 0.8}`}
      {...common}
    />
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">
      {(Object.keys(RESULT_COLORS) as BpmResult[]).map((result) => (
        <li key={result} className="flex items-center gap-1.5">
          <svg viewBox="-7 -7 14 14" className="size-3.5" aria-hidden>
            <Marker result={result} cx={0} cy={0} size={4.5} />
          </svg>
          {RESULT_LABELS[result]}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <svg viewBox="0 0 16 4" className="h-1 w-4" aria-hidden>
          <line
            x1={0}
            x2={16}
            y1={2}
            y2={2}
            stroke="#d4d4d8"
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        </svg>
        Target
      </li>
    </ul>
  );
}

/** Every session, newest first: the chart's data as a list, with delete. */
function LogList({ itemId, logs }: { itemId: string; logs: BpmLogResponse[] }) {
  const deleteLog = useDeleteBpmLog(itemId);

  function handleDelete(log: BpmLogResponse) {
    const when = dateTimeFormat.format(new Date(log.loggedAt));
    if (window.confirm(`Delete the ${log.bpm} BPM session from ${when}?`)) deleteLog.mutate(log.id);
  }

  return (
    <div>
      <ul className="max-h-56 divide-y divide-zinc-800 overflow-y-auto">
        {[...logs].reverse().map((log) => (
          <li key={log.id} className="flex items-center justify-between gap-3 py-1.5">
            <span className="text-zinc-400">{dateTimeFormat.format(new Date(log.loggedAt))}</span>
            <span className="flex items-center gap-3">
              <span className="font-medium tabular-nums">{log.bpm} BPM</span>
              <span className="flex w-24 items-center gap-1.5 text-zinc-300">
                <svg viewBox="-7 -7 14 14" className="size-3.5" aria-hidden>
                  <Marker result={log.result} cx={0} cy={0} size={4.5} />
                </svg>
                {RESULT_LABELS[log.result]}
              </span>
              <button
                onClick={() => handleDelete(log)}
                disabled={deleteLog.isPending}
                aria-label={`Delete the ${log.bpm} BPM session from ${dateTimeFormat.format(new Date(log.loggedAt))}`}
                className="text-red-400 hover:underline disabled:opacity-50"
              >
                Delete
              </button>
            </span>
          </li>
        ))}
      </ul>
      {deleteLog.isError && (
        <p role="alert" className="mt-1 text-red-400">
          Could not delete: {deleteLog.error.message}
        </p>
      )}
    </div>
  );
}
