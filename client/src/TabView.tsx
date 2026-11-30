import { useEffect, useRef, useState } from 'react';
import { AlphaTabApi, synth, type json } from '@coderline/alphatab';
import { MAX_BPM, MIN_BPM } from '@practice/shared';
import { useWakeLock } from './wakeLock';

// alphaTab's AlphaTexErrorWithDiagnostics, as far as this view reads it.
type TexError = Error & {
  iterateDiagnostics?: () => Iterable<{
    severity: number;
    message: string;
    start?: { line: number; col: number };
  }>;
};

const ERROR_SEVERITY = 2;
const MAX_SHOWN_ERRORS = 5;

// alphaTab clamps playbackSpeed to this range without saying so
// (SynthConstants.MinPlaybackSpeed / MaxPlaybackSpeed, not exported).
const MIN_PLAYBACK_SPEED = 0.125;
const MAX_PLAYBACK_SPEED = 8;

// The player that's playing, so starting another one pauses it.
let playingApi: AlphaTabApi | null = null;

/** Pauses whichever tab is playing, e.g. when its view is hidden. */
export function pauseTabPlayback() {
  playingApi?.pause();
}

/** Readable lines for an alphaTab error: its alphaTex syntax errors if it has them. */
function errorLines(error: TexError): string[] {
  const lines = [...(error.iterateDiagnostics?.() ?? [])]
    .filter((diagnostic) => diagnostic.severity === ERROR_SEVERITY)
    .map(({ message, start }) => {
      // Some messages list every allowed value; the first sentence is enough.
      const short = message.length > 160 ? `${message.slice(0, 160)}…` : message;
      return start ? `Line ${start.line}, column ${start.col}: ${short}` : short;
    });
  return lines.length > 0 ? lines : [error.message];
}

type TabViewProps = {
  /** alphaTex source. */
  tex: string;
  /** Show the player. Off for the editor preview, so no soundfont is loaded. */
  player?: boolean;
  /** The tempo to play at first: the item's next BPM, if it has one. */
  bpm?: number | null;
};

/** Renders alphaTex with alphaTab and plays it back at a chosen BPM. */
export default function TabView({ tex, player = false, bpm = null }: TabViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [api, setApi] = useState<AlphaTabApi | null>(null);
  // alphaTex syntax errors, and anything else that went wrong (e.g. the soundfont).
  const [errors, setErrors] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Set while api.tex runs: it parses synchronously, so errors raised then are the tab's.
  const parsingRef = useRef(false);
  // The tab's own starting tempo, which playback speed is relative to.
  const [scoreTempo, setScoreTempo] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  useWakeLock(playing);
  const [looping, setLooping] = useState(false);
  const [metronome, setMetronome] = useState(false);
  // Kept as typed so the field can be cleared; null follows the default.
  const [typedBpm, setTypedBpm] = useState<string | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    const scrollElement = scrollRef.current;
    if (!element || !scrollElement) return;
    const settings: json.SettingsJson = {
      core: { fontDirectory: '/font/' },
      display: { scale: 0.85 },
      player: player
        ? {
            playerMode: 'EnabledSynthesizer',
            soundFont: '/soundfont/sonivox.sf3',
            // Follow the cursor inside the sheet's own box, and only once it
            // leaves view, so the page and the controls stay put while playing.
            scrollElement,
            scrollMode: 'OffScreen',
          }
        : { playerMode: 'Disabled' },
    };
    const instance = new AlphaTabApi(element, settings);
    const unsubscribe = [
      instance.error.on((error: TexError) => {
        if (parsingRef.current || error.iterateDiagnostics) setErrors(errorLines(error));
        else setLoadError(error.message);
      }),
      instance.scoreLoaded.on((score) => setScoreTempo(score.tempo)),
      instance.playerReady.on(() => setReady(true)),
      instance.playerStateChanged.on((event) => {
        const nowPlaying = event.state === synth.PlayerState.Playing;
        if (nowPlaying) {
          if (playingApi && playingApi !== instance) playingApi.pause();
          playingApi = instance;
        } else if (playingApi === instance) {
          playingApi = null;
        }
        setPlaying(nowPlaying);
      }),
    ];
    setApi(instance);
    return () => {
      unsubscribe.forEach((off) => off());
      if (playingApi === instance) playingApi = null;
      instance.destroy();
      setApi(null);
      setReady(false);
      setPlaying(false);
    };
  }, [player]);

  useEffect(() => {
    if (!api || tex.trim() === '') return;
    setErrors([]);
    parsingRef.current = true;
    try {
      api.tex(tex);
    } finally {
      parsingRef.current = false;
    }
  }, [api, tex]);

  const defaultBpm = bpm ?? scoreTempo;
  const bpmText = typedBpm ?? defaultBpm?.toString() ?? '';
  const playBpm = Number(bpmText);
  // Within the app's BPM limits and the speeds alphaTab can play this tab at.
  const minBpm = scoreTempo
    ? Math.max(MIN_BPM, Math.ceil(scoreTempo * MIN_PLAYBACK_SPEED))
    : MIN_BPM;
  const maxBpm = scoreTempo
    ? Math.min(MAX_BPM, Math.floor(scoreTempo * MAX_PLAYBACK_SPEED))
    : MAX_BPM;
  const bpmValid = Number.isInteger(playBpm) && playBpm >= minBpm && playBpm <= maxBpm;
  const broken = errors.length > 0 || loadError !== null;

  useEffect(() => {
    if (api && scoreTempo && bpmValid) api.playbackSpeed = playBpm / scoreTempo;
  }, [api, scoreTempo, bpmValid, playBpm]);

  useEffect(() => {
    if (api) api.isLooping = looping;
  }, [api, looping]);

  useEffect(() => {
    if (api) api.metronomeVolume = metronome ? 1 : 0;
  }, [api, metronome]);

  const buttonClass =
    'rounded-md bg-zinc-700 px-3 py-1 font-medium hover:bg-zinc-600 disabled:opacity-50';
  const toggleClass = (on: boolean) =>
    `rounded-md px-3 py-1 font-medium ${on ? 'bg-emerald-700 hover:bg-emerald-600' : 'bg-zinc-700 hover:bg-zinc-600'}`;

  return (
    <div className="space-y-2">
      {player && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button
            onClick={() => api?.playPause()}
            disabled={!ready || !bpmValid || broken}
            className="rounded-md bg-emerald-600 px-3 py-1 font-semibold hover:bg-emerald-500 disabled:opacity-50"
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <button onClick={() => api?.stop()} disabled={!ready} className={buttonClass}>
            Stop
          </button>
          <button
            onClick={() => setLooping((on) => !on)}
            aria-pressed={looping}
            className={toggleClass(looping)}
          >
            Loop
          </button>
          <button
            onClick={() => setMetronome((on) => !on)}
            aria-pressed={metronome}
            className={toggleClass(metronome)}
          >
            Metronome
          </button>
          <label className="ml-auto flex items-center gap-2">
            <span className="text-zinc-400">BPM</span>
            <input
              type="number"
              inputMode="numeric"
              min={minBpm}
              max={maxBpm}
              step={1}
              value={bpmText}
              onChange={(event) => setTypedBpm(event.target.value)}
              aria-invalid={!bpmValid}
              className="w-20 rounded-md border border-zinc-600 bg-zinc-900 px-2 py-1 tabular-nums aria-invalid:border-red-500"
            />
          </label>
          {!ready && !broken && <p className="w-full text-zinc-400">Loading sounds…</p>}
          {scoreTempo !== null && (
            <p className="w-full text-zinc-400">
              Written at {scoreTempo} BPM
              {bpm !== null && typedBpm === null && bpmValid && ' · playing at your next tempo'}
            </p>
          )}
          {!bpmValid && (
            <p role="alert" className="w-full text-red-400">
              Choose a BPM from {minBpm} to {maxBpm}
              {scoreTempo !== null && maxBpm - minBpm < MAX_BPM - MIN_BPM && ' for this tab'}.
            </p>
          )}
        </div>
      )}

      {loadError && (
        <p role="alert" className="rounded-md bg-red-950/60 p-2 text-sm text-red-300">
          Could not load the player: {loadError}
        </p>
      )}

      {errors.length > 0 && (
        <div role="alert" className="rounded-md bg-red-950/60 p-2 text-sm text-red-300">
          <p className="font-medium">This tab has errors:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {errors.slice(0, MAX_SHOWN_ERRORS).map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
          {errors.length > MAX_SHOWN_ERRORS && (
            <p className="mt-1">…and {errors.length - MAX_SHOWN_ERRORS} more.</p>
          )}
        </div>
      )}

      {/* alphaTab draws in black, so the music sits on a light sheet. It scrolls
          on its own, so a long tab doesn't push the controls off screen. */}
      <div
        ref={scrollRef}
        className="relative max-h-[60vh] overflow-x-hidden overflow-y-auto rounded-lg bg-zinc-50 text-black"
      >
        <div ref={containerRef} />
      </div>
    </div>
  );
}
