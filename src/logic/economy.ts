// Экономика: награда за заезд, цены и покупка улучшения бака.
import { REWARD, TANK, TRACK, UPGRADE_PRICES } from '../config';
import type { RewardBreakdown, RunOutcome, RunResult, SaveData } from './types';

/** Награда: floor(distanceM * REWARD.coinsPerMeter) + REWARD.finishBonus при финише. distanceM < 0 считается 0. */
export function calcReward(distanceM: number, finished: boolean): RewardBreakdown {
  const meters = Math.max(0, distanceM);
  const distance = Math.floor(meters * REWARD.coinsPerMeter);
  const finishBonus = finished ? REWARD.finishBonus : 0;
  return { distance, finishBonus, total: distance + finishBonus };
}

/** Цена перехода с уровня level на level+1; null, если level уже максимальный. */
export function upgradePrice(level: number): number | null {
  if (!Number.isInteger(level) || level < TANK.minLevel || level >= TANK.maxLevel) {
    return null;
  }
  return UPGRADE_PRICES[level - TANK.minLevel] ?? null;
}

/** Уровень не максимальный и монет хватает на upgradePrice. */
export function canBuy(save: SaveData): boolean {
  const price = upgradePrice(save.tankLevel);
  return price !== null && save.coins >= price;
}

/** Новый SaveData после покупки (монеты списаны, уровень +1) или null, если купить нельзя. Не мутирует вход. */
export function buyUpgrade(save: SaveData): SaveData | null {
  if (!canBuy(save)) {
    return null;
  }
  const price = upgradePrice(save.tankLevel) as number;
  return { ...save, coins: save.coins - price, tankLevel: save.tankLevel + 1 };
}

/**
 * Итог заезда: считает награду, начисляет монеты, обновляет рекорд.
 * distanceM ограничивается [0, TRACK.lengthM] и округляется вниз. Не мутирует вход.
 */
export function settleRun(
  save: SaveData,
  distanceM: number,
  outcome: RunOutcome,
): { save: SaveData; result: RunResult } {
  const clamped = Number.isNaN(distanceM) ? 0 : Math.min(TRACK.lengthM, Math.max(0, distanceM));
  const distance = Math.floor(clamped);
  const finished = outcome === 'finish';
  const reward = calcReward(distance, finished);
  const isRecord = distance > save.bestDistanceM;

  const nextSave: SaveData = {
    ...save,
    coins: save.coins + reward.total,
    bestDistanceM: Math.max(save.bestDistanceM, distance),
  };
  const result: RunResult = { distanceM: distance, outcome, reward, isRecord };
  return { save: nextSave, result };
}
