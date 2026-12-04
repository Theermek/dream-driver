// Экономика: награда за заезд, цены и покупка улучшения бака.
// Шаг 2: только сигнатуры. Реализация и тесты — шаг 3a.
import type { RewardBreakdown, RunOutcome, RunResult, SaveData } from './types';

/** Награда: floor(distanceM * REWARD.coinsPerMeter) + REWARD.finishBonus при финише. distanceM < 0 считается 0. */
export function calcReward(_distanceM: number, _finished: boolean): RewardBreakdown {
  throw new Error('not implemented');
}

/** Цена перехода с уровня level на level+1; null, если level уже максимальный. */
export function upgradePrice(_level: number): number | null {
  throw new Error('not implemented');
}

/** Уровень не максимальный и монет хватает на upgradePrice. */
export function canBuy(_save: SaveData): boolean {
  throw new Error('not implemented');
}

/** Новый SaveData после покупки (монеты списаны, уровень +1) или null, если купить нельзя. Не мутирует вход. */
export function buyUpgrade(_save: SaveData): SaveData | null {
  throw new Error('not implemented');
}

/**
 * Итог заезда: считает награду, начисляет монеты, обновляет рекорд.
 * distanceM ограничивается [0, TRACK.lengthM] и округляется вниз. Не мутирует вход.
 */
export function settleRun(
  _save: SaveData,
  _distanceM: number,
  _outcome: RunOutcome,
): { save: SaveData; result: RunResult } {
  throw new Error('not implemented');
}
