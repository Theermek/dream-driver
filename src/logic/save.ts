// Сохранение прогресса. Хранилище передаётся параметром (в игре — window.localStorage).
// Шаг 2: только сигнатуры. Реализация и тесты — шаг 3a.
import type { KeyValueStorage, SaveData } from './types';

/** Новый объект со значениями START_SAVE. */
export function defaultSave(): SaveData {
  throw new Error('not implemented');
}

/**
 * Читает STORAGE_KEY. Нет записи, битый JSON или неверные поля → defaultSave().
 * Числа: coins и bestDistanceM >= 0, tankLevel — целое в [minLevel, maxLevel]; иначе поле берётся из defaultSave().
 * Исключения хранилища (например, приватный режим) не пробрасываются.
 */
export function loadSave(_storage: KeyValueStorage): SaveData {
  throw new Error('not implemented');
}

/** Пишет JSON в STORAGE_KEY. Исключения хранилища глотаются. */
export function writeSave(_storage: KeyValueStorage, _save: SaveData): void {
  throw new Error('not implemented');
}

/** Удаляет STORAGE_KEY и возвращает defaultSave(). */
export function resetSave(_storage: KeyValueStorage): SaveData {
  throw new Error('not implemented');
}
