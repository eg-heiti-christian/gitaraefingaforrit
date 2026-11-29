import { describe, expect, it } from 'vitest';
import { MAX_BPM, MIN_BPM, suggestNextBpm, type BpmResult } from '@practice/shared';

/** Logs from "newest first" pairs, e.g. log([120, 'clean'], [120, 'clean']). */
const log = (...entries: [number, BpmResult][]) =>
  entries.map(([bpm, result]) => ({ bpm, result }));

describe('suggestNextBpm', () => {
  it('suggests nothing before the first log', () => {
    expect(suggestNextBpm([], 160, 5)).toBeNull();
  });

  it('holds after one clean session', () => {
    expect(suggestNextBpm(log([120, 'clean']), 160, 5)).toMatchObject({
      bpm: 120,
      reason: 'hold',
    });
  });

  it('goes up a step after two clean sessions in a row', () => {
    expect(suggestNextBpm(log([120, 'clean'], [120, 'clean']), 160, 5)).toMatchObject({
      bpm: 125,
      reason: 'up',
    });
  });

  it('counts a clean session at a faster tempo before', () => {
    expect(suggestNextBpm(log([115, 'clean'], [120, 'clean']), 160, 5)).toMatchObject({
      bpm: 120,
      reason: 'up',
    });
  });

  it('holds after the first clean session at a new, faster tempo', () => {
    expect(suggestNextBpm(log([125, 'clean'], [120, 'clean']), 160, 5)).toMatchObject({
      bpm: 125,
      reason: 'hold',
    });
  });

  it('holds when shaky', () => {
    expect(suggestNextBpm(log([125, 'shaky'], [120, 'clean']), 160, 5)).toMatchObject({
      bpm: 125,
      reason: 'hold',
    });
  });

  it('needs the two clean sessions to be in a row', () => {
    expect(
      suggestNextBpm(log([120, 'clean'], [120, 'shaky'], [120, 'clean']), 160, 5),
    ).toMatchObject({ bpm: 120, reason: 'hold' });
  });

  it('drops a step after struggling', () => {
    expect(suggestNextBpm(log([130, 'struggled'], [125, 'clean']), 160, 5)).toMatchObject({
      bpm: 125,
      reason: 'down',
    });
  });

  it('goes back to the last clean tempo after struggling twice', () => {
    expect(
      suggestNextBpm(
        log([135, 'struggled'], [135, 'struggled'], [130, 'shaky'], [120, 'clean']),
        160,
        5,
      ),
    ).toMatchObject({ bpm: 120, reason: 'back-to-clean' });
  });

  it('drops at least a step after struggling twice, even with a clean tempo just below', () => {
    expect(
      suggestNextBpm(log([120, 'struggled'], [120, 'struggled'], [119, 'clean']), 160, 5),
    ).toMatchObject({ bpm: 115, reason: 'back-to-clean' });
  });

  it('holds at a tempo past the target after one clean session there', () => {
    expect(suggestNextBpm(log([165, 'clean'], [150, 'clean']), 160, 5)).toMatchObject({
      bpm: 165,
      reason: 'hold',
    });
  });

  it('drops two steps after struggling twice with no slower clean session', () => {
    expect(
      suggestNextBpm(log([135, 'struggled'], [135, 'struggled'], [140, 'clean']), 160, 5),
    ).toMatchObject({ bpm: 125, reason: 'back-to-clean' });
  });

  it('halves the step within 10% of the target', () => {
    // 144 is 90% of 160; a step of 5 halves to 3 (rounded).
    expect(suggestNextBpm(log([144, 'clean'], [144, 'clean']), 160, 5)).toMatchObject({
      bpm: 147,
      reason: 'up',
    });
    expect(suggestNextBpm(log([143, 'clean'], [143, 'clean']), 160, 5)).toMatchObject({
      bpm: 148,
    });
  });

  it('never halves the step below 1', () => {
    expect(suggestNextBpm(log([150, 'clean'], [150, 'clean']), 160, 1)).toMatchObject({
      bpm: 151,
    });
  });

  it('never suggests going past the target', () => {
    expect(suggestNextBpm(log([158, 'clean'], [158, 'clean']), 160, 5)).toMatchObject({
      bpm: 160,
      reason: 'up',
    });
  });

  it('reports the target reached after two clean sessions at it', () => {
    expect(suggestNextBpm(log([160, 'clean'], [160, 'clean']), 160, 5)).toMatchObject({
      bpm: 160,
      reason: 'at-target',
    });
  });

  it('keeps going up without a target', () => {
    expect(suggestNextBpm(log([200, 'clean'], [200, 'clean']), null, 10)).toMatchObject({
      bpm: 210,
      reason: 'up',
    });
  });

  it('stays within the BPM limits', () => {
    expect(suggestNextBpm(log([22, 'struggled']), null, 5)?.bpm).toBe(MIN_BPM);
    expect(suggestNextBpm(log([398, 'clean'], [398, 'clean']), null, 5)?.bpm).toBe(MAX_BPM);
  });

  it('suggests a burst 10% above the next tempo, past the target and within the limit', () => {
    expect(suggestNextBpm(log([120, 'clean'], [120, 'clean']), 160, 5)?.burstBpm).toBe(138);
    expect(suggestNextBpm(log([160, 'clean'], [160, 'clean']), 160, 5)?.burstBpm).toBe(176);
    expect(suggestNextBpm(log([390, 'clean']), null, 5)?.burstBpm).toBe(MAX_BPM);
  });
});
