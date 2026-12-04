import { describe, expect, it } from 'vitest';
import { FUEL, TANK } from '../config';
import { burnFuel, fuelPercent, isLowFuel, tankCapacity } from './fuel';

describe('tankCapacity', () => {
  it('возвращает ёмкость по уровню (индекс 0 = уровень 1)', () => {
    expect(tankCapacity(1)).toBe(TANK.capacityL[0]);
    expect(tankCapacity(5)).toBe(TANK.capacityL[4]);
  });

  it('уровни ниже минимума прижимаются к minLevel', () => {
    expect(tankCapacity(0)).toBe(TANK.capacityL[0]);
    expect(tankCapacity(-3)).toBe(TANK.capacityL[0]);
  });

  it('уровни выше максимума прижимаются к maxLevel', () => {
    expect(tankCapacity(TANK.maxLevel + 1)).toBe(TANK.capacityL[TANK.capacityL.length - 1]);
    expect(tankCapacity(99)).toBe(TANK.capacityL[TANK.capacityL.length - 1]);
  });
});

describe('burnFuel', () => {
  it('при газе расходует FUEL.burnLPerSecGas * dt', () => {
    expect(burnFuel(10, 2, true)).toBeCloseTo(10 - FUEL.burnLPerSecGas * 2);
  });

  it('без газа топливо не меняется', () => {
    expect(burnFuel(10, 2, false)).toBe(10);
  });

  it('пустой бак остаётся нулём и не уходит в минус', () => {
    expect(burnFuel(0, 1, true)).toBe(0);
  });

  it('расход больше остатка даёт ноль, а не отрицательное значение', () => {
    expect(burnFuel(0.5, 10, true)).toBe(0);
  });

  it('отрицательный dt не добавляет топливо', () => {
    expect(burnFuel(10, -5, true)).toBe(10);
  });
});

describe('fuelPercent', () => {
  it('полный бак — 100', () => {
    expect(fuelPercent(TANK.capacityL[0], TANK.capacityL[0])).toBe(100);
  });

  it('пустой бак — 0', () => {
    expect(fuelPercent(0, TANK.capacityL[0])).toBe(0);
  });

  it('округляет вверх: остаток топлива не показывается как 0%', () => {
    expect(fuelPercent(1, 3)).toBe(34);
    expect(fuelPercent(0.001, TANK.capacityL[0])).toBe(1);
  });

  it('нулевая или отрицательная ёмкость даёт 0', () => {
    expect(fuelPercent(10, 0)).toBe(0);
    expect(fuelPercent(10, -5)).toBe(0);
  });

  it('значения вне диапазона прижимаются к 0..100', () => {
    expect(fuelPercent(-1, 10)).toBe(0);
    expect(fuelPercent(15, 10)).toBe(100);
  });
});

describe('isLowFuel', () => {
  it('порог включительно: lowPercent — уже мало', () => {
    expect(isLowFuel(FUEL.lowPercent)).toBe(true);
  });

  it('выше порога — не мало', () => {
    expect(isLowFuel(FUEL.lowPercent + 1)).toBe(false);
  });

  it('ноль — мало', () => {
    expect(isLowFuel(0)).toBe(true);
  });
});
