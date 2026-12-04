import { describe, expect, it } from 'vitest';
import { TRACK } from '../config';
import { buildTrack, groundHeightAt } from './track';

describe('buildTrack', () => {
  const track = buildTrack();

  it('starts at 0 and covers the track plus the finish area', () => {
    expect(track.points[0]).toEqual({ x: 0, y: 0 });
    expect(track.points[track.points.length - 1].x).toBe(TRACK.lengthM + TRACK.flatFinishM);
    expect(track.finishM).toBe(TRACK.lengthM);
  });

  it('is deterministic', () => {
    expect(buildTrack()).toEqual(track);
  });

  it('keeps points sorted by x with segmentM spacing', () => {
    for (let i = 1; i < track.points.length; i++) {
      const dx = track.points[i].x - track.points[i - 1].x;
      expect(dx).toBeGreaterThan(0);
      expect(dx).toBeLessThanOrEqual(TRACK.segmentM);
    }
  });

  it('is flat at the start and after the finish', () => {
    for (const p of track.points) {
      if (p.x <= TRACK.flatStartM || p.x >= TRACK.lengthM) expect(p.y).toBeCloseTo(0, 6);
    }
  });

  it('has hills in the middle', () => {
    const heights = track.points.map((p) => Math.abs(p.y));
    expect(Math.max(...heights)).toBeGreaterThan(1);
  });

  it('copies crates from config', () => {
    expect(track.crates).toEqual(TRACK.crates.map((c) => ({ ...c })));
  });
});

describe('groundHeightAt', () => {
  const track = {
    points: [
      { x: 0, y: 0 },
      { x: 10, y: 5 },
      { x: 20, y: -5 },
    ],
    crates: [],
    finishM: 20,
  };

  it('returns exact heights at points', () => {
    expect(groundHeightAt(track, 10)).toBe(5);
  });

  it('interpolates between points', () => {
    expect(groundHeightAt(track, 5)).toBeCloseTo(2.5);
    expect(groundHeightAt(track, 15)).toBeCloseTo(0);
  });

  it('clamps outside the range', () => {
    expect(groundHeightAt(track, -3)).toBe(0);
    expect(groundHeightAt(track, 99)).toBe(-5);
  });
});
