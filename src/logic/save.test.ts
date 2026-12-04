import { describe, expect, it } from 'vitest';
import { START_SAVE, STORAGE_KEY, TANK } from '../config';
import { defaultSave, loadSave, resetSave, writeSave } from './save';
import type { KeyValueStorage, SaveData } from './types';

class MemoryStorage implements KeyValueStorage {
  readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

class ThrowingStorage implements KeyValueStorage {
  getItem(): string | null {
    throw new Error('denied');
  }
  setItem(): void {
    throw new Error('quota');
  }
  removeItem(): void {
    throw new Error('denied');
  }
}

const SAMPLE: SaveData = { coins: 120, tankLevel: 3, bestDistanceM: 642 };

describe('defaultSave', () => {
  it('совпадает с START_SAVE', () => {
    expect(defaultSave()).toEqual(START_SAVE);
  });

  it('возвращает новый объект при каждом вызове', () => {
    const a = defaultSave();
    a.coins = 999;
    expect(defaultSave().coins).toBe(START_SAVE.coins);
  });
});

describe('writeSave и loadSave', () => {
  it('записанное читается обратно', () => {
    const storage = new MemoryStorage();
    writeSave(storage, SAMPLE);
    expect(loadSave(storage)).toEqual(SAMPLE);
  });

  it('пишет под STORAGE_KEY', () => {
    const storage = new MemoryStorage();
    writeSave(storage, SAMPLE);
    expect(storage.data.has(STORAGE_KEY)).toBe(true);
  });

  it('нет записи — defaultSave', () => {
    expect(loadSave(new MemoryStorage())).toEqual(defaultSave());
  });

  it('битый JSON — defaultSave', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{not json');
    expect(loadSave(storage)).toEqual(defaultSave());
  });

  it('JSON не объект (число, null, массив) — defaultSave', () => {
    for (const raw of ['42', 'null', '[1,2]', '"text"']) {
      const storage = new MemoryStorage();
      storage.setItem(STORAGE_KEY, raw);
      expect(loadSave(storage)).toEqual(defaultSave());
    }
  });

  it('каждое неверное поле заменяется дефолтным, верные сохраняются', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ coins: -5, tankLevel: 2.5, bestDistanceM: 300 }),
    );
    expect(loadSave(storage)).toEqual({
      coins: START_SAVE.coins,
      tankLevel: START_SAVE.tankLevel,
      bestDistanceM: 300,
    });
  });

  it('нечисловые и нефинитные значения заменяются дефолтом', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ coins: '10', tankLevel: null, bestDistanceM: 'x' }));
    expect(loadSave(storage)).toEqual(defaultSave());
  });

  it('tankLevel вне диапазона заменяется дефолтом', () => {
    for (const level of [TANK.minLevel - 1, TANK.maxLevel + 1]) {
      const storage = new MemoryStorage();
      storage.setItem(STORAGE_KEY, JSON.stringify({ ...SAMPLE, tankLevel: level }));
      expect(loadSave(storage).tankLevel).toBe(START_SAVE.tankLevel);
    }
  });

  it('границы допустимых значений сохраняются', () => {
    const storage = new MemoryStorage();
    const edge: SaveData = { coins: 0, tankLevel: TANK.maxLevel, bestDistanceM: 0 };
    writeSave(storage, edge);
    expect(loadSave(storage)).toEqual(edge);
  });

  it('writeSave не пишет лишние поля', () => {
    const storage = new MemoryStorage();
    writeSave(storage, { ...SAMPLE, extra: 1 } as SaveData);
    expect(JSON.parse(storage.data.get(STORAGE_KEY) as string)).toEqual(SAMPLE);
  });

  it('исключение при чтении — defaultSave, без броска', () => {
    expect(loadSave(new ThrowingStorage())).toEqual(defaultSave());
  });

  it('исключение при записи глотается', () => {
    expect(() => writeSave(new ThrowingStorage(), SAMPLE)).not.toThrow();
  });
});

describe('resetSave', () => {
  it('удаляет запись и возвращает defaultSave', () => {
    const storage = new MemoryStorage();
    writeSave(storage, SAMPLE);
    expect(resetSave(storage)).toEqual(defaultSave());
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
    expect(loadSave(storage)).toEqual(defaultSave());
  });

  it('исключение при удалении глотается', () => {
    expect(resetSave(new ThrowingStorage())).toEqual(defaultSave());
  });
});
