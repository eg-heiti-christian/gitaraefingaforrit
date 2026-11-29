// A short chime for when a practice countdown ends, made with Web Audio so
// there's no sound file to load. Browsers only let audio start after a user
// gesture, so unlockChime() is called from the timer's Start button; the chime
// that plays minutes later then uses the already running context.

let context: AudioContext | null = null;

/** Never throws: without Web Audio the timer just runs silently. */
export function unlockChime() {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {
    context = null;
  }
}

export function playChime() {
  try {
    chime();
  } catch {
    // A missing chime shouldn't stop the timer from finishing.
  }
}

function chime() {
  if (!context) return;
  const start = context.currentTime;
  // Three rising notes: A5, C#6, E6.
  [880, 1108.73, 1318.51].forEach((frequency, i) => {
    const at = start + i * 0.18;
    const osc = context!.createOscillator();
    const gain = context!.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
    osc.connect(gain).connect(context!.destination);
    osc.start(at);
    osc.stop(at + 0.65);
  });
}
