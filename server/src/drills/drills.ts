// Practice drills for metal lead guitar, added to an account by
// `npm run seed:drills`. All in A minor, standard tuning; the tab is alphaTex.
// Generated once and then edited by hand: the drills test checks every tab parses.

import type { ItemRequest } from '@practice/shared';

/**
 * A starter item. seedDrills saves one without practiceMinutes as a stopwatch;
 * STARTER_ITEMS fills in a default unless a drill sets its own, null included.
 */
export type Drill = Omit<ItemRequest, 'practiceMinutes'> & {
  practiceMinutes?: number | null;
  tab: string;
};

export const DRILLS: readonly Drill[] = [
  {
    name: 'A minor pentatonic: box 1 (5th fret)',
    description:
      'The root shape most solos start from: roots on the 5th fret of the low and high E strings and the 7th fret of the D string. Index on 5, ring or pinky on 7–8. Up and down in triplets, alternate picking, saying the note names. Start around 70.',
    targetBpm: 140,
    bpmStep: 5,
    tags: ['pentatonic', 'scales'],
    tab: '\\title "A minor pentatonic: box 1 (5th fret)"\n\\tempo 140\n.\n:8 {tu 3} 5.6 8.6 5.5 7.5 5.4 7.4 5.3 7.3 5.2 8.2 5.1 8.1 |\n8.1 5.1 8.2 5.2 7.3 5.3 7.4 5.4 7.5 5.5 8.6 5.6 |',
  },
  {
    name: 'A minor pentatonic: box 2 (7th fret)',
    description:
      'Starts on C, sharing its low notes with the top of box 1. Roots on the D string (7) and B string (10). Up and down in triplets, alternate picking, saying the note names. Start around 70.',
    targetBpm: 140,
    bpmStep: 5,
    tags: ['pentatonic', 'scales'],
    tab: '\\title "A minor pentatonic: box 2 (7th fret)"\n\\tempo 140\n.\n:8 {tu 3} 8.6 10.6 7.5 10.5 7.4 10.4 7.3 9.3 8.2 10.2 8.1 10.1 |\n10.1 8.1 10.2 8.2 9.3 7.3 10.4 7.4 10.5 7.5 10.6 8.6 |',
  },
  {
    name: 'A minor pentatonic: box 3 (10th fret)',
    description:
      'Starts on D. Root on the A string (12) and the B string (10). Watch the shift on the G string, which drops to the 9th fret. Up and down in triplets, alternate picking, saying the note names. Start around 70.',
    targetBpm: 140,
    bpmStep: 5,
    tags: ['pentatonic', 'scales'],
    tab: '\\title "A minor pentatonic: box 3 (10th fret)"\n\\tempo 140\n.\n:8 {tu 3} 10.6 12.6 10.5 12.5 10.4 12.4 9.3 12.3 10.2 13.2 10.1 12.1 |\n12.1 10.1 13.2 10.2 12.3 9.3 12.4 10.4 12.5 10.5 12.6 10.6 |',
  },
  {
    name: 'A minor pentatonic: box 4 (12th fret)',
    description:
      'Starts on E. Landmarks: the root A on the A string (12) and the G string (14). The B string shifts up to the 13th fret. Up and down in triplets, alternate picking, saying the note names. Start around 70.',
    targetBpm: 140,
    bpmStep: 5,
    tags: ['pentatonic', 'scales'],
    tab: '\\title "A minor pentatonic: box 4 (12th fret)"\n\\tempo 140\n.\n:8 {tu 3} 12.6 15.6 12.5 15.5 12.4 14.4 12.3 14.3 13.2 15.2 12.1 15.1 |\n15.1 12.1 15.2 13.2 14.3 12.3 14.4 12.4 15.5 12.5 15.6 12.6 |',
  },
  {
    name: 'A minor pentatonic: box 5 (14th fret)',
    description:
      'Starts on G and leads back into box 1 an octave up (17th fret). Roots on the low and high E strings at 17 and the G string at 14. Up and down in triplets, alternate picking, saying the note names. Start around 70.',
    targetBpm: 140,
    bpmStep: 5,
    tags: ['pentatonic', 'scales'],
    tab: '\\title "A minor pentatonic: box 5 (14th fret)"\n\\tempo 140\n.\n:8 {tu 3} 15.6 17.6 15.5 17.5 14.4 17.4 14.3 17.3 15.2 17.2 15.1 17.1 |\n17.1 15.1 17.2 15.2 17.3 14.3 17.4 14.4 17.5 15.5 17.6 15.6 |',
  },
  {
    name: 'A minor pentatonic: connecting all five boxes',
    description:
      'The B and high E strings of each box in turn, from box 1 at the 5th fret to its octave at the 17th and back. Shows how the boxes link along the neck. Alternate picking; start around 60.',
    targetBpm: 120,
    bpmStep: 5,
    tags: ['pentatonic', 'scales'],
    tab: '\\title "A minor pentatonic: connecting all five boxes"\n\\tempo 120\n.\n:16 5.2 8.2 5.1 8.1 8.2 10.2 8.1 10.1 10.2 13.2 10.1 12.1 13.2 15.2 12.1 15.1 |\n15.2 17.2 15.1 17.1 17.2 20.2 17.1 20.1 17.1 15.1 17.2 15.2 15.1 12.1 15.2 13.2 |\n12.1 10.1 13.2 10.2 10.1 8.1 10.2 8.2 8.1 5.1 8.2 5.2 :4 5.1{v} |',
  },
  {
    name: 'A minor pentatonic diagonal: boxes 1–2–3',
    description:
      'Climbs from box 1 into box 2 at the D string and box 3 at the B string, covering two octaves on a diagonal. Shift the whole hand on those string changes; keep it in time. Start around 65.',
    targetBpm: 130,
    bpmStep: 5,
    tags: ['pentatonic', 'scales'],
    tab: '\\title "A minor pentatonic diagonal: boxes 1–2–3"\n\\tempo 130\n.\n:8 {tu 3} 5.6 8.6 5.5 7.5 7.4 10.4 7.3 9.3 10.2 13.2 10.1 12.1 |\n12.1 10.1 13.2 10.2 9.3 7.3 10.4 7.4 7.5 5.5 8.6 5.6 |',
  },
  {
    name: 'A minor pentatonic diagonal: three notes per string',
    description:
      'Three notes per string from the 5th fret to the 22nd, moving up the neck one step per string. The wide stretches build reach, and the even note groups suit fast alternate-picked runs. Start around 50.',
    targetBpm: 100,
    bpmStep: 5,
    tags: ['pentatonic', 'scales'],
    tab: '\\title "A minor pentatonic diagonal: three notes per string"\n\\tempo 100\n.\n\\ts 3 4 :16 {tu 6} 5.6 8.6 10.6 7.5 10.5 12.5 10.4 12.4 14.4 12.3 14.3 17.3 15.2 17.2 20.2 17.1 20.1 22.1 |\n22.1 20.1 17.1 20.2 17.2 15.2 17.3 14.3 12.3 14.4 12.4 10.4 12.5 10.5 7.5 10.6 8.6 5.6 |',
  },
  {
    name: 'A minor pentatonic diagonal: slide shifts',
    description:
      'The three-note-per-string diagonal played without stretching: index, ring, then slide the ring finger up to shift position (down: slide from the top note). Smooth, vocal-sounding runs across the neck. Start around 50.',
    targetBpm: 90,
    bpmStep: 5,
    tags: ['pentatonic', 'scales'],
    tab: '\\title "A minor pentatonic diagonal: slide shifts"\n\\tempo 90\n.\n\\ts 3 4 :16 {tu 6} 5.6 8.6{sl} 10.6 7.5 10.5{sl} 12.5 10.4 12.4{sl} 14.4 12.3 14.3{sl} 17.3 15.2 17.2{sl} 20.2 17.1 20.1{sl} 22.1 |\n22.1{sl} 20.1 17.1 20.2{sl} 17.2 15.2 17.3{sl} 14.3 12.3 14.4{sl} 12.4 10.4 12.5{sl} 10.5 7.5 10.6{sl} 8.6 5.6 |',
  },
  {
    name: 'Chromatic 1-2-3-4 spider',
    description:
      'One finger per fret, up all six strings, then one fret higher back down. Strict alternate picking starting with a downstroke. Keep fingers close to the frets and leave each one down until the string change. Start around 60.',
    targetBpm: 140,
    bpmStep: 5,
    tags: ['alternate picking', 'warm-up'],
    tab: '\\title "Chromatic 1-2-3-4 spider"\n\\tempo 140\n.\n:16 5.6 6.6 7.6 8.6 5.5 6.5 7.5 8.5 5.4 6.4 7.4 8.4 5.3 6.3 7.3 8.3 |\n5.2 6.2 7.2 8.2 5.1 6.1 7.1 8.1 9.1 8.1 7.1 6.1 9.2 8.2 7.2 6.2 |\n9.3 8.3 7.3 6.3 9.4 8.4 7.4 6.4 9.5 8.5 7.5 6.5 9.6 8.6 7.6 6.6 |',
  },
  {
    name: 'A minor scale, three notes per string',
    description:
      'A natural minor from the 5th fret across all six strings and back, in sextuplets. Strict alternate picking: each string starts on the opposite stroke from the last. Accent the first note of each beat. Start around 60.',
    targetBpm: 140,
    bpmStep: 5,
    tags: ['scales', 'alternate picking'],
    tab: '\\title "A minor scale, three notes per string"\n\\tempo 140\n.\n\\ts 3 4 :16 {tu 6} 5.6 7.6 8.6 5.5 7.5 8.5 5.4 7.4 9.4 5.3 7.3 9.3 6.2 8.2 10.2 7.1 8.1 10.1 |\n10.1 8.1 7.1 10.2 8.2 6.2 9.3 7.3 5.3 9.4 7.4 5.4 8.5 7.5 5.5 8.6 7.6 5.6 |',
  },
  {
    name: 'A minor scale in groups of four',
    description:
      'Ascending sequence through the three-note-per-string A minor shape: 1-2-3-4, 2-3-4-5 and so on. Alternate picking. Sequences break the up-and-down habit and are the backbone of shred runs. Start around 60.',
    targetBpm: 130,
    bpmStep: 5,
    tags: ['scales', 'alternate picking'],
    tab: '\\title "A minor scale in groups of four"\n\\tempo 130\n.\n:16 5.6 7.6 8.6 5.5 7.6 8.6 5.5 7.5 8.6 5.5 7.5 8.5 5.5 7.5 8.5 5.4 |\n7.5 8.5 5.4 7.4 8.5 5.4 7.4 9.4 5.4 7.4 9.4 5.3 7.4 9.4 5.3 7.3 |\n9.4 5.3 7.3 9.3 5.3 7.3 9.3 6.2 7.3 9.3 6.2 8.2 9.3 6.2 8.2 10.2 |\n6.2 8.2 10.2 7.1 8.2 10.2 7.1 8.1 10.2 7.1 8.1 10.1 :4 12.1{v} |',
  },
  {
    name: 'Descending six-note pattern',
    description:
      'Neoclassical sextuplets: three notes on the high E, three on the B, then one scale step lower. Alternate picking. Lock each group to the beat so it lands on the downbeat. Start around 55.',
    targetBpm: 120,
    bpmStep: 5,
    tags: ['scales', 'alternate picking'],
    tab: '\\title "Descending six-note pattern"\n\\tempo 120\n.\n:16 {tu 6} 17.1 15.1 13.1 17.2 15.2 13.2 15.1 13.1 12.1 15.2 13.2 12.2 13.1 12.1 10.1 13.2 12.2 10.2 12.1 10.1 8.1 12.2 10.2 8.2 |\n10.1 8.1 7.1 10.2 8.2 6.2 8.1 7.1 5.1 8.2 6.2 5.2 7.1 5.1 3.1 6.2 5.2 3.2 5.1 3.1 1.1 5.2 3.2 1.2 |',
  },
  {
    name: 'Pedal-point lick on the B string',
    description:
      'Melody notes alternate with a repeated pedal note on one string, through Am–G–F–E (harmonic minor on E). Alternate picking; let the pedal note stay steady while the melody moves. Start around 70.',
    targetBpm: 140,
    bpmStep: 5,
    tags: ['alternate picking'],
    tab: '\\title "Pedal-point lick on the B string"\n\\tempo 140\n.\n:16 13.2 10.2 12.2 10.2 13.2 10.2 15.2 10.2 13.2 10.2 12.2 10.2 8.2 10.2 12.2 10.2 |\n12.2 8.2 10.2 8.2 12.2 8.2 13.2 8.2 12.2 8.2 10.2 8.2 6.2 8.2 10.2 8.2 |\n10.2 6.2 8.2 6.2 10.2 6.2 12.2 6.2 10.2 6.2 8.2 6.2 5.2 6.2 8.2 6.2 |\n9.2 5.2 6.2 5.2 9.2 5.2 10.2 5.2 9.2 5.2 6.2 5.2 3.2 5.2 6.2 5.2 |',
  },
  {
    name: 'Inside and outside string crossing',
    description:
      'Two notes per string on the B and high E. Bar 1 starts with a downstroke, bar 2 with an upstroke, so you practise both crossing motions: picking around the strings and between them. Keep the pick close to the strings. Start around 60.',
    targetBpm: 130,
    bpmStep: 5,
    tags: ['alternate picking'],
    tab: '\\title "Inside and outside string crossing"\n\\tempo 130\n.\n:16 5.2{sd} 8.2{su} 5.1{sd} 7.1{su} 5.2{sd} 8.2{su} 5.1{sd} 7.1{su} 5.2{sd} 8.2{su} 5.1{sd} 7.1{su} 5.2{sd} 8.2{su} 5.1{sd} 7.1{su} |\n5.2{su} 8.2{sd} 5.1{su} 7.1{sd} 5.2{su} 8.2{sd} 5.1{su} 7.1{sd} 5.2{su} 8.2{sd} 5.1{su} 7.1{sd} 5.2{su} 8.2{sd} 5.1{su} 7.1{sd} |',
  },
  {
    name: 'String-skipping arpeggios',
    description:
      'Am, C, G and E triads across the D, G and high E strings, skipping the B string for wide intervals. Alternate picking; mute the skipped string with the fretting hand. Start around 55.',
    targetBpm: 110,
    bpmStep: 5,
    tags: ['arpeggios', 'string skipping'],
    tab: '\\title "String-skipping arpeggios"\n\\tempo 110\n.\n:16 7.4 10.4 9.3 8.1 12.1 8.1 9.3 10.4 7.4 10.4 9.3 8.1 12.1 8.1 9.3 10.4 |\n10.4 14.4 12.3 12.1 15.1 12.1 12.3 14.4 10.4 14.4 12.3 12.1 15.1 12.1 12.3 14.4 |\n5.4 9.4 7.3 7.1 10.1 7.1 7.3 9.4 5.4 9.4 7.3 7.1 10.1 7.1 7.3 9.4 |\n2.4 6.4 4.3 4.1 7.1 4.1 4.3 6.4 2.4 6.4 4.3 4.1 7.1 4.1 4.3 6.4 |',
  },
  {
    name: 'Three-note-per-string legato',
    description:
      'A minor across six strings: pick only the first note on each string, hammer-on going up and pull-off going down. Aim for every note as loud as the picked one; pull off slightly downward. Start around 60.',
    targetBpm: 140,
    bpmStep: 5,
    tags: ['legato', 'scales'],
    tab: '\\title "Three-note-per-string legato"\n\\tempo 140\n.\n\\ts 3 4 :16 {tu 6} 5.6{h} 7.6{h} 8.6 5.5{h} 7.5{h} 8.5 5.4{h} 7.4{h} 9.4 5.3{h} 7.3{h} 9.3 6.2{h} 8.2{h} 10.2 7.1{h} 8.1{h} 10.1 |\n10.1{h} 8.1{h} 7.1 10.2{h} 8.2{h} 6.2 9.3{h} 7.3{h} 5.3 9.4{h} 7.4{h} 5.4 8.5{h} 7.5{h} 5.5 8.6{h} 7.6{h} 5.6 |',
  },
  {
    name: 'Pentatonic legato rolls',
    description:
      'Box 1 of A minor pentatonic in six-note groups: two strings down, one string back, and so on. Pick once per string, pull off going down and hammer on going up. Classic rock and metal legato flurries. Start around 55.',
    targetBpm: 110,
    bpmStep: 5,
    tags: ['legato', 'pentatonic'],
    tab: '\\title "Pentatonic legato rolls"\n\\tempo 110\n.\n:16 {tu 6} 8.1{h} 5.1 8.2{h} 5.2 7.3{h} 5.3 8.2{h} 5.2 7.3{h} 5.3 7.4{h} 5.4 7.3{h} 5.3 7.4{h} 5.4 7.5{h} 5.5 7.4{h} 5.4 7.5{h} 5.5 8.6{h} 5.6 |\n5.6{h} 8.6 5.5{h} 7.5 5.4{h} 7.4 5.5{h} 7.5 5.4{h} 7.4 5.3{h} 7.3 5.4{h} 7.4 5.3{h} 7.3 5.2{h} 8.2 5.3{h} 7.3 5.2{h} 8.2 5.1{h} 8.1 |',
  },
  {
    name: 'Hammer-ons from nowhere',
    description:
      'The three-note-per-string A minor scale with no picking at all: the first note on each string is hammered on from nowhere (marked as fretting-hand tapping). Builds fretting-hand strength and fluid legato. Start around 50.',
    targetBpm: 120,
    bpmStep: 5,
    tags: ['legato'],
    tab: '\\title "Hammer-ons from nowhere"\n\\tempo 120\n.\n\\ts 3 4 :16 {tu 6} 5.6{lht h} 7.6{h} 8.6 5.5{lht h} 7.5{h} 8.5 5.4{lht h} 7.4{h} 9.4 5.3{lht h} 7.3{h} 9.3 6.2{lht h} 8.2{h} 10.2 7.1{lht h} 8.1{h} 10.1 |\n10.1{lht h} 8.1{h} 7.1 10.2{lht h} 8.2{h} 6.2 9.3{lht h} 7.3{h} 5.3 9.4{lht h} 7.4{h} 5.4 8.5{lht h} 7.5{h} 5.5 8.6{lht h} 7.6{h} 5.6 |',
  },
  {
    name: 'Two-string sweeps with hammer-on and pull-off',
    description:
      'The smallest sweep: one downstroke across B and high E, hammer on, then one upstroke back with a pull-off. Am, G, F and E. Let the pick fall through the strings rather than picking each one. Start around 50.',
    targetBpm: 100,
    bpmStep: 5,
    tags: ['sweep picking', 'arpeggios'],
    tab: '\\title "Two-string sweeps with hammer-on and pull-off"\n\\tempo 100\n.\n:16 {tu 6} 5.2{sd} 5.1{sd h} 8.1 8.1{su h} 5.1 5.2{su} 5.2{sd} 5.1{sd h} 8.1 8.1{su h} 5.1 5.2{su} 3.2{sd} 3.1{sd h} 7.1 7.1{su h} 3.1 3.2{su} 3.2{sd} 3.1{sd h} 7.1 7.1{su h} 3.1 3.2{su} |\n6.2{sd} 5.1{sd h} 8.1 8.1{su h} 5.1 6.2{su} 6.2{sd} 5.1{sd h} 8.1 8.1{su h} 5.1 6.2{su} 5.2{sd} 4.1{sd h} 7.1 7.1{su h} 4.1 5.2{su} 5.2{sd} 4.1{sd h} 7.1 7.1{su h} 4.1 5.2{su} |',
  },
  {
    name: 'Three-string triad sweeps',
    description:
      'Am, G, F and E triads on the G, B and high E strings, rolling up and down without stopping. Roll the fretting finger so only one note rings at a time. Strokes are marked. Start around 50.',
    targetBpm: 110,
    bpmStep: 5,
    tags: ['sweep picking', 'arpeggios'],
    tab: '\\title "Three-string triad sweeps"\n\\tempo 110\n.\n:16 14.3{sd} 13.2{sd} 12.1{sd} 13.2{su} 14.3{su} 13.2{sd} 12.1{sd} 13.2{su} 12.3{su} 12.2{sd} 10.1{sd} 12.2{su} 12.3{su} 12.2{sd} 10.1{sd} 12.2{su} |\n10.3{su} 10.2{sd} 8.1{sd} 10.2{su} 10.3{su} 10.2{sd} 8.1{sd} 10.2{su} 9.3{su} 9.2{sd} 7.1{sd} 9.2{su} 9.3{su} 9.2{sd} 7.1{sd} 9.2{su} |',
  },
  {
    name: 'Five-string minor arpeggio sweep',
    description:
      'A minor from the A string 12th fret up to the high E 17th (hammer-on, pull-off at the top), then D minor at the 5th fret. One continuous down sweep, one up sweep. Mute every string except the one sounding. Start around 45.',
    targetBpm: 100,
    bpmStep: 5,
    tags: ['sweep picking', 'arpeggios'],
    tab: '\\title "Five-string minor arpeggio sweep"\n\\tempo 100\n.\n:16 {tu 6} 12.5{sd h} 15.5 14.4{sd} 14.3{sd} 13.2{sd} 12.1{sd h} 17.1{h} 12.1 13.2{su} 14.3{su} 14.4{su} 15.5{su h} 12.5{h} 15.5 14.4{sd} 14.3{sd} 13.2{sd} 12.1{sd h} 17.1{h} 12.1 13.2{su} 14.3{su} 14.4{su} 15.5{su} |\n5.5{sd h} 8.5 7.4{sd} 7.3{sd} 6.2{sd} 5.1{sd h} 10.1{h} 5.1 6.2{su} 7.3{su} 7.4{su} 8.5{su h} 5.5{h} 8.5 7.4{sd} 7.3{sd} 6.2{sd} 5.1{sd h} 10.1{h} 5.1 6.2{su} 7.3{su} 7.4{su} 8.5{su} |',
  },
  {
    name: 'Five-string major sweeps in minor thirds',
    description:
      'One major arpeggio shape (root on the A string) moved up in minor thirds: E, G, Bb, Db, a diminished cycle heard all over metal. Rolling down and up sweeps; strokes are marked. Start around 45.',
    targetBpm: 100,
    bpmStep: 5,
    tags: ['sweep picking', 'arpeggios'],
    tab: '\\title "Five-string major sweeps in minor thirds"\n\\tempo 100\n.\n:16 7.5{sd} 6.4{sd} 4.3{sd} 5.2{sd} 4.1{sd} 5.2{su} 4.3{su} 6.4{su} 7.5{su} 6.4{sd} 4.3{sd} 5.2{sd} 4.1{sd} 5.2{su} 4.3{su} 6.4{su} |\n10.5{su} 9.4{sd} 7.3{sd} 8.2{sd} 7.1{sd} 8.2{su} 7.3{su} 9.4{su} 10.5{su} 9.4{sd} 7.3{sd} 8.2{sd} 7.1{sd} 8.2{su} 7.3{su} 9.4{su} |\n13.5{su} 12.4{sd} 10.3{sd} 11.2{sd} 10.1{sd} 11.2{su} 10.3{su} 12.4{su} 13.5{su} 12.4{sd} 10.3{sd} 11.2{sd} 10.1{sd} 11.2{su} 10.3{su} 12.4{su} |\n16.5{su} 15.4{sd} 13.3{sd} 14.2{sd} 13.1{sd} 14.2{su} 13.3{su} 15.4{su} 16.5{su} 15.4{sd} 13.3{sd} 14.2{sd} 13.1{sd} 14.2{su} 13.3{su} 15.4{su} |',
  },
  {
    name: 'Single-string tapping triplets',
    description:
      'Tap, pull off, hammer on, all on the B string: Am, F, G, E. Pull the tapping finger slightly sideways off the string so the lower note sounds. Mute the other strings with the side of the picking hand. Start around 55.',
    targetBpm: 120,
    bpmStep: 5,
    tags: ['tapping'],
    tab: '\\title "Single-string tapping triplets"\n\\tempo 120\n.\n:16 {tu 6} 17.2{tt h} 10.2{h} 13.2 17.2{tt h} 10.2{h} 13.2 17.2{tt h} 10.2{h} 13.2 17.2{tt h} 10.2{h} 13.2 17.2{tt h} 10.2{h} 13.2 17.2{tt h} 10.2{h} 13.2 17.2{tt h} 10.2{h} 13.2 17.2{tt h} 10.2{h} 13.2 |\n18.2{tt h} 10.2{h} 13.2 18.2{tt h} 10.2{h} 13.2 18.2{tt h} 10.2{h} 13.2 18.2{tt h} 10.2{h} 13.2 18.2{tt h} 10.2{h} 13.2 18.2{tt h} 10.2{h} 13.2 18.2{tt h} 10.2{h} 13.2 18.2{tt h} 10.2{h} 13.2 |\n20.2{tt h} 12.2{h} 15.2 20.2{tt h} 12.2{h} 15.2 20.2{tt h} 12.2{h} 15.2 20.2{tt h} 12.2{h} 15.2 20.2{tt h} 12.2{h} 15.2 20.2{tt h} 12.2{h} 15.2 20.2{tt h} 12.2{h} 15.2 20.2{tt h} 12.2{h} 15.2 |\n17.2{tt h} 9.2{h} 12.2 17.2{tt h} 9.2{h} 12.2 17.2{tt h} 9.2{h} 12.2 17.2{tt h} 9.2{h} 12.2 17.2{tt h} 9.2{h} 12.2 17.2{tt h} 9.2{h} 12.2 17.2{tt h} 9.2{h} 12.2 17.2{tt h} 9.2{h} 12.2 |',
  },
  {
    name: 'Tapped arpeggios with string skipping',
    description:
      'Tap, pull off, hammer on, on the G string then the high E, skipping the B string: Am, F, G, E. The first note on each new string is the tap. Mute the B string with the fretting hand. Start around 50.',
    targetBpm: 100,
    bpmStep: 5,
    tags: ['tapping', 'arpeggios', 'string skipping'],
    tab: '\\title "Tapped arpeggios with string skipping"\n\\tempo 100\n.\n:16 {tu 6} 14.3{tt h} 5.3{h} 9.3 17.1{tt h} 8.1{h} 12.1 14.3{tt h} 5.3{h} 9.3 17.1{tt h} 8.1{h} 12.1 17.3{tt h} 10.3{h} 14.3 20.1{tt h} 13.1{h} 17.1 17.3{tt h} 10.3{h} 14.3 20.1{tt h} 13.1{h} 17.1 |\n19.3{tt h} 12.3{h} 16.3 22.1{tt h} 15.1{h} 19.1 19.3{tt h} 12.3{h} 16.3 22.1{tt h} 15.1{h} 19.1 16.3{tt h} 9.3{h} 13.3 19.1{tt h} 12.1{h} 16.1 16.3{tt h} 9.3{h} 13.3 19.1{tt h} 12.1{h} 16.1 |',
  },
  {
    name: 'Bend accuracy and vibrato',
    description:
      'Play the target note, then bend up to it: whole steps on the B and G strings, a half step on the B string. Bend with three fingers and match the pitch exactly. The last bar holds a bend and finishes with wide vibrato. Tempo matters less than pitch.',
    targetBpm: 80,
    bpmStep: 2,
    tags: ['bends'],
    tab: '\\title "Bend accuracy and vibrato"\n\\tempo 80\n.\n :4 10.2 8.2{b (0 4)} 10.2 8.2{b (0 4)} |\n6.2 5.2{b (0 2)} 6.2 5.2{b (0 2)} |\n7.3 5.3{b (0 4)} 7.3 5.3{b (0 4)} |\n:2 15.2{b (0 4)} 17.1{vw} |',
  },
  {
    name: 'Pentatonic sixes across positions',
    description:
      'A minor pentatonic in six-note groups on the top two strings, three notes per string, moving down the neck one position per beat and back up. Alternate picking. A staple of fast metal solos. Start around 55.',
    targetBpm: 120,
    bpmStep: 5,
    tags: ['pentatonic', 'alternate picking'],
    tab: '\\title "Pentatonic sixes across positions"\n\\tempo 120\n.\n:16 {tu 6} 17.1 15.1 12.1 17.2 15.2 13.2 15.1 12.1 10.1 15.2 13.2 10.2 12.1 10.1 8.1 13.2 10.2 8.2 10.1 8.1 5.1 10.2 8.2 5.2 |\n5.2 8.2 10.2 5.1 8.1 10.1 8.2 10.2 13.2 8.1 10.1 12.1 10.2 13.2 15.2 10.1 12.1 15.1 13.2 15.2 17.2 12.1 15.1 17.1 |',
  },
];
