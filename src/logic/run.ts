// Условия окончания заезда.
import { RUN_END, TRACK } from '../config';
import type { RunOutcome, RunSample, RunTimers } from './types';

/** Нормализует угол в диапазон (-180, 180]. */
export function normalizeAngleDeg(deg: number): number {
  const a = ((deg % 360) + 360) % 360;
  return a > 180 ? a - 360 : a;
}

/**
 * Один шаг проверки окончания заезда. Не мутирует timers.
 * Порядок приоритетов: finish (distanceM >= TRACK.lengthM) → flip → fuel.
 * flip: |normalizeAngleDeg(angleDeg)| > RUN_END.flipAngleDeg непрерывно >= RUN_END.flipSec, иначе flipSec сбрасывается в 0.
 * fuel: fuelL <= 0 и speedMps < RUN_END.stallSpeedMps непрерывно >= RUN_END.stallSec, иначе stallSec сбрасывается в 0.
 */
export function checkRunEnd(
  timers: RunTimers,
  sample: RunSample,
  dtSec: number,
): { timers: RunTimers; outcome: RunOutcome | null } {
  const dt = Math.max(0, dtSec);

  const flipping = Math.abs(normalizeAngleDeg(sample.angleDeg)) > RUN_END.flipAngleDeg;
  const flipSec = flipping ? timers.flipSec + dt : 0;

  const stalled = sample.fuelL <= 0 && sample.speedMps < RUN_END.stallSpeedMps;
  const stallSec = stalled ? timers.stallSec + dt : 0;

  let outcome: RunOutcome | null = null;
  if (sample.distanceM >= TRACK.lengthM) {
    outcome = 'finish';
  } else if (flipSec >= RUN_END.flipSec) {
    outcome = 'flip';
  } else if (stallSec >= RUN_END.stallSec) {
    outcome = 'fuel';
  }

  return { timers: { flipSec, stallSec }, outcome };
}
