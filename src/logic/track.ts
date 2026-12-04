// Геометрия трассы из TRACK.
import { TRACK } from '../config';
import type { TrackData, Vec2M } from './types';

function smoothstep(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/** Доля холмов в точке x: 0 на ровных участках, плавно 1 между ними. */
function hillWeight(xM: number): number {
  const rampIn = smoothstep((xM - TRACK.flatStartM) / TRACK.rampM);
  const rampOut = smoothstep((TRACK.lengthM - xM) / TRACK.rampM);
  return Math.min(rampIn, rampOut);
}

function rawHeight(xM: number): number {
  return TRACK.hills.reduce(
    (sum, h) => sum + h.amplitudeM * Math.sin((2 * Math.PI * xM) / h.wavelengthM),
    0,
  );
}

/**
 * Детерминированно строит трассу: ровный участок flatStartM, холмы (сумма синусоид TRACK.hills),
 * ровный участок у финиша. Точки с шагом segmentM, от 0 до lengthM + flatFinishM; y(0) = 0.
 */
export function buildTrack(): TrackData {
  const endM = TRACK.lengthM + TRACK.flatFinishM;
  const points: Vec2M[] = [];
  for (let x = 0; x <= endM; x += TRACK.segmentM) {
    points.push({ x, y: rawHeight(x) * hillWeight(x) });
  }
  if (points[points.length - 1].x < endM) {
    points.push({ x: endM, y: 0 });
  }
  return {
    points,
    crates: TRACK.crates.map((c) => ({ xM: c.xM, stack: c.stack })),
    finishM: TRACK.lengthM,
  };
}

/** Высота рельефа в точке x (линейная интерполяция по points). */
export function groundHeightAt(track: TrackData, xM: number): number {
  const pts = track.points;
  if (xM <= pts[0].x) return pts[0].y;
  const last = pts[pts.length - 1];
  if (xM >= last.x) return last.y;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].x <= xM) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  return a.y + ((b.y - a.y) * (xM - a.x)) / (b.x - a.x);
}
