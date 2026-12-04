// Топливо: ёмкость бака и расход.
import { FUEL, TANK } from '../config';

/** Ёмкость бака в литрах для уровня; уровень вне [minLevel, maxLevel] прижимается к границе. */
export function tankCapacity(level: number): number {
  const safe = Number.isNaN(level) ? TANK.minLevel : level;
  const clamped = Math.min(TANK.maxLevel, Math.max(TANK.minLevel, Math.floor(safe)));
  return TANK.capacityL[clamped - TANK.minLevel];
}

/** Остаток после кадра: при gas вычитается FUEL.burnLPerSecGas * dtSec, без газа не меняется. Не меньше 0. */
export function burnFuel(fuelL: number, dtSec: number, gas: boolean): number {
  const remaining = gas ? fuelL - FUEL.burnLPerSecGas * Math.max(0, dtSec) : fuelL;
  return Math.max(0, remaining);
}

/** Процент топлива 0..100 для HUD, округление вверх: 0% только при пустом баке. capacityL <= 0 → 0. */
export function fuelPercent(fuelL: number, capacityL: number): number {
  if (!(capacityL > 0)) {
    return 0;
  }
  const percent = Math.ceil((fuelL * 100) / capacityL);
  return Math.min(100, Math.max(0, percent));
}

/** Пора ли подсвечивать топливо как «мало»: percent <= FUEL.lowPercent. */
export function isLowFuel(percent: number): boolean {
  return percent <= FUEL.lowPercent;
}
