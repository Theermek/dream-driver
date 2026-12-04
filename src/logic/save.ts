// Сохранение прогресса. Хранилище передаётся параметром (в игре — window.localStorage).
import { START_SAVE, STORAGE_KEY, TANK } from '../config';
import type { KeyValueStorage, SaveData } from './types';

/** Новый объект со значениями START_SAVE. */
export function defaultSave(): SaveData {
  return { ...START_SAVE };
}

function isNonNegativeFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isValidTankLevel(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= TANK.minLevel &&
    value <= TANK.maxLevel
  );
}

/**
 * Читает STORAGE_KEY. Нет записи, битый JSON или неверные поля → defaultSave().
 * Числа: coins и bestDistanceM >= 0, tankLevel — целое в [minLevel, maxLevel]; иначе поле берётся из defaultSave().
 * Исключения хранилища (например, приватный режим) не пробрасываются.
 */
export function loadSave(storage: KeyValueStorage): SaveData {
  const fallback = defaultSave();
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return fallback;
  }
  if (raw === null) {
    return fallback;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fallback;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return fallback;
  }

  const data = parsed as Record<string, unknown>;
  return {
    coins: isNonNegativeFinite(data.coins) ? data.coins : fallback.coins,
    tankLevel: isValidTankLevel(data.tankLevel) ? data.tankLevel : fallback.tankLevel,
    bestDistanceM: isNonNegativeFinite(data.bestDistanceM)
      ? data.bestDistanceM
      : fallback.bestDistanceM,
  };
}

/** Пишет JSON в STORAGE_KEY. Исключения хранилища глотаются. */
export function writeSave(storage: KeyValueStorage, save: SaveData): void {
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        coins: save.coins,
        tankLevel: save.tankLevel,
        bestDistanceM: save.bestDistanceM,
      }),
    );
  } catch {
    // Хранилище недоступно (приватный режим, переполнение) — прогресс просто не сохраняется.
  }
}

/** Удаляет STORAGE_KEY и возвращает defaultSave(). */
export function resetSave(storage: KeyValueStorage): SaveData {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Хранилище недоступно — сбрасывать нечего.
  }
  return defaultSave();
}
