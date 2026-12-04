// Условия окончания заезда.
// Шаг 2: только сигнатуры. Реализация и тесты — шаг 3a.
import type { RunOutcome, RunSample, RunTimers } from './types';

/** Нормализует угол в диапазон (-180, 180]. */
export function normalizeAngleDeg(_deg: number): number {
  throw new Error('not implemented');
}

/**
 * Один шаг проверки окончания заезда. Не мутирует timers.
 * Порядок приоритетов: finish (distanceM >= TRACK.lengthM) → flip → fuel.
 * flip: |normalizeAngleDeg(angleDeg)| > RUN_END.flipAngleDeg непрерывно >= RUN_END.flipSec, иначе flipSec сбрасывается в 0.
 * fuel: fuelL <= 0 и speedMps < RUN_END.stallSpeedMps непрерывно >= RUN_END.stallSec, иначе stallSec сбрасывается в 0.
 */
export function checkRunEnd(
  _timers: RunTimers,
  _sample: RunSample,
  _dtSec: number,
): { timers: RunTimers; outcome: RunOutcome | null } {
  throw new Error('not implemented');
}
