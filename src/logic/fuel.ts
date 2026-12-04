// Топливо: ёмкость бака и расход.
// Шаг 2: только сигнатуры. Реализация и тесты — шаг 3a.

/** Ёмкость бака в литрах для уровня; уровень вне [minLevel, maxLevel] прижимается к границе. */
export function tankCapacity(_level: number): number {
  throw new Error('not implemented');
}

/** Остаток после кадра: при gas вычитается FUEL.burnLPerSecGas * dtSec, без газа не меняется. Не меньше 0. */
export function burnFuel(_fuelL: number, _dtSec: number, _gas: boolean): number {
  throw new Error('not implemented');
}

/** Процент топлива 0..100 (округление вниз), для HUD. capacityL <= 0 → 0. */
export function fuelPercent(_fuelL: number, _capacityL: number): number {
  throw new Error('not implemented');
}

/** Пора ли подсвечивать топливо как «мало»: percent <= FUEL.lowPercent. */
export function isLowFuel(_percent: number): boolean {
  throw new Error('not implemented');
}
