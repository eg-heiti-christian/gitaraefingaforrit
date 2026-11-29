// Solos to learn, added with the drills by `npm run seed:drills`.
//
// Recorded solos are copyrighted, so those items carry a description only:
// add the tab yourself from a licensed source (the band's official tab book,
// or a licensed site such as Songsterr) when you start learning one. Their
// target tempo is left for you to set from the recording.
//
// The études are original short solos in A minor, with tab, that practise
// the same skills from beginner to intermediate level.

import { DRILLS, type Drill } from './drills.js';

const LICENSED_TAB = 'Add the tab from a licensed source.';

function song(name: string, about: string): Drill {
  return {
    name: `Learn: ${name}`,
    description: `${about} ${LICENSED_TAB}`,
    targetBpm: null,
    bpmStep: 5,
    tab: '',
    tags: ['solo', 'song'],
  };
}

const ETUDE_TAGS = ['solo', 'étude'];

export const SONG_SOLOS: readonly Drill[] = [
  // Beginner
  song(
    'Wish You Were Here intro solo (Pink Floyd)',
    'Beginner. Short lead phrases in one minor pentatonic box, with hammer-ons, pull-offs and small bends. Little hand movement, so you can focus on clean, in-tune bends.',
  ),
  song(
    'Nothing Else Matters solo (Metallica)',
    'Beginner. Slow, melodic and almost all minor pentatonic. Work on expressive bends and vibrato; learn it phrase by phrase and hum each phrase before playing it.',
  ),
  song(
    'Countdown to Extinction solo (Megadeth)',
    'Beginner. A short, simple solo, often recommended as one of the most approachable in metal. A good first full solo to play along with the recording.',
  ),
  song(
    'Fade to Black intro solo (Metallica)',
    'Beginner to intermediate. A melodic lead over clean arpeggios: long bends, slides and vibrato. Often suggested as the first Metallica solo to learn.',
  ),
  song(
    'Paranoid solo (Black Sabbath)',
    'Beginner to intermediate. Fast, repeated minor pentatonic licks in one box at a quick tempo. Loop each lick slowly until it is even, then string them together.',
  ),
  // Intermediate
  song(
    'Enter Sandman solo (Metallica)',
    'Intermediate. Pentatonic and blues licks with wah, fast repeated licks and big bends over a heavy riff. Builds stamina and shows how to phrase a metal solo.',
  ),
  song(
    'The Trooper solos (Iron Maiden)',
    'Intermediate. Two solos over a fast gallop: quick pentatonic and minor-scale runs, bends and vibrato. Good for keeping lead lines locked to a driving rhythm.',
  ),
  song(
    "Sweet Child O' Mine solo (Guns N' Roses)",
    'Intermediate. Moves through minor pentatonic, natural minor and harmonic minor ideas, with a wah section and a fast finish. Tuned down a half step on the record.',
  ),
  song(
    'Comfortably Numb outro solo (Pink Floyd)',
    'Intermediate. A masterclass in phrasing: big, controlled bends (including pre-bends), slow vibrato and space between phrases, mostly B minor pentatonic.',
  ),
];

export const ETUDES: readonly Drill[] = [
  {
    name: 'Solo étude 1: pentatonic bends (beginner)',
    description:
      'An original 8-bar solo over Am–G–F–E in A minor pentatonic box 1. Whole-step bends, vibrato and a rest to breathe. Make every bend reach pitch and every held note sing. Start around 60.',
    targetBpm: 90,
    bpmStep: 5,
    tags: ETUDE_TAGS,
    tab: String.raw`\title "Solo étude 1: pentatonic bends"
\tempo 90
.
:8 5.3{txt "Am"} 7.3 5.2 8.2 :4 5.1 8.2{b (0 4)} |
:2 5.1{v} :4 8.1 5.1 |
:8 8.2{txt "G"} 5.2 7.3 5.3 :4 7.3{b (0 4)} 5.3 |
:2 7.4{v} r |
:8 5.1{txt "F"} 8.1 5.1 8.1 :4 8.2{b (0 4)} 5.2 |
:8 7.3 5.3 7.4 5.4 :2 7.4{v} |
:8 8.1{txt "E"} 5.1 8.2 5.2 :4 7.3{b (0 4)} 5.3 |
:1 7.4{txt "Am" vw} |`,
  },
  {
    name: 'Solo étude 2: across the neck (beginner)',
    description:
      'An original 8-bar solo over Am–C–G–Am that slides from box 1 into the box 1 extension at the 10th fret. Pull-offs, a slide, a quick 16th-note lick and double stops. Start around 60.',
    targetBpm: 100,
    bpmStep: 5,
    tags: ETUDE_TAGS,
    tab: String.raw`\title "Solo étude 2: across the neck"
\tempo 100
.
:8 8.1{txt "Am" h} 5.1 8.2{h} 5.2 :4 7.3{b (0 4)} 5.3 |
:8 7.3{sl} 9.3 10.2 8.2 :2 10.2{v} |
:8 10.2{txt "C"} 13.2 10.1 12.1 :4 13.2{b (0 4)} 10.2 |
:8 12.1{h} 10.1 13.2{h} 10.2 :2 12.3{v} |
:16 10.1{txt "G"} 12.1 10.1 12.1 :8 10.1 13.2 :4 12.3{b (0 4)} 9.3 |
:2 12.4{v} r |
:4 (13.2 12.1){txt "Am"} (13.2 12.1) (10.2 10.1) (8.2 8.1) |
:1 10.2{vw} |`,
  },
  {
    name: 'Solo étude 3: harmonic minor legato (intermediate)',
    description:
      'An original 4-bar solo over Am–Dm–E–Am in A harmonic minor (G# over the E chord). A legato run, a pedal-tone lick and a descending legato run that resolves G# to A. Start around 55.',
    targetBpm: 110,
    bpmStep: 5,
    tags: ETUDE_TAGS,
    tab: String.raw`\title "Solo étude 3: harmonic minor legato"
\tempo 110
.
:16 5.3{txt "Am" h} 7.3{h} 9.3 6.2{h} 9.2{h} 10.2 7.1{h} 8.1{h} 10.1{h} 8.1{h} 7.1 9.2 :4 10.2{v} |
:16 10.1{txt "Dm"} 6.2 10.2 6.2 10.1 6.2 10.2 6.2 :8 7.3 10.2 :4 6.2{v} |
:16 10.1{txt "E" h} 7.1 9.2{h} 6.2 9.3{h} 7.3 9.4{h} 6.4 :8 7.5 9.4 :4 6.4 |
:4 7.4{txt "Am"} 7.3{b (0 4)} :2 10.2{vw} |`,
  },
  {
    name: 'Solo étude 4: shred phrases (intermediate)',
    description:
      'An original 4-bar solo over Am–F–G/E–Am joining the drills into music: pentatonic sixes, a pedal-point lick, three-string sweeps and a bend to finish. Start around 50 and keep each technique clean.',
    targetBpm: 100,
    bpmStep: 5,
    tags: ETUDE_TAGS,
    tab: String.raw`\title "Solo étude 4: shred phrases"
\tempo 100
.
:16 17.1{txt "Am" tu 6} 15.1{tu 6} 12.1{tu 6} 17.2{tu 6} 15.2{tu 6} 13.2{tu 6} 15.1{tu 6} 12.1{tu 6} 10.1{tu 6} 15.2{tu 6} 13.2{tu 6} 10.2{tu 6} :4 12.3{b (0 4)} 9.3 |
:16 13.2{txt "F"} 10.2 12.2 10.2 13.2 10.2 15.2 10.2 :2 8.1{v} |
:16 12.3{txt "G" sd} 12.2{sd} 10.1{sd} 12.2{su} 12.3{su} 12.2{sd} 10.1{sd} 12.2{su} 9.3{txt "E" su} 9.2{sd} 7.1{sd} 9.2{su} 9.3{su} 9.2{sd} 7.1{sd} 9.2{su} |
:4 15.2{txt "Am" b (0 4)} 12.1 :2 17.1{vw} |`,
  },
];

export const SOLOS: readonly Drill[] = [...ETUDES, ...SONG_SOLOS];

// Timer lengths for the starter items: short focused drills, longer solos.
const DRILL_MINUTES = 5;
const SOLO_MINUTES = 10;

const withMinutes = (minutes: number) => (drill: Drill) => ({
  ...drill,
  // An explicit null keeps the drill a stopwatch.
  practiceMinutes: drill.practiceMinutes === undefined ? minutes : drill.practiceMinutes,
});

/** Everything the seed adds, in practice order. */
export const STARTER_ITEMS: readonly Drill[] = [
  ...DRILLS.map(withMinutes(DRILL_MINUTES)),
  ...SOLOS.map(withMinutes(SOLO_MINUTES)),
];
