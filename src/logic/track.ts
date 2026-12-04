// Геометрия трассы из TRACK. Шаг 2: только сигнатура. Реализация и тест — шаг 3c.
import type { TrackData } from './types';

/**
 * Детерминированно строит трассу: ровный участок flatStartM, холмы (сумма синусоид TRACK.hills),
 * ровный участок у финиша. Точки с шагом segmentM, от 0 до lengthM + flatFinishM; y(0) = 0.
 */
export function buildTrack(): TrackData {
  throw new Error('not implemented');
}

/** Высота рельефа в точке x (линейная интерполяция по points). */
export function groundHeightAt(_track: TrackData, _xM: number): number {
  throw new Error('not implemented');
}
