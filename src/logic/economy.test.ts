import { describe, expect, it } from 'vitest';
import { REWARD, START_SAVE, TANK, TRACK, UPGRADE_PRICES } from '../config';
import { buyUpgrade, calcReward, canBuy, settleRun, upgradePrice } from './economy';
import type { SaveData } from './types';

const save = (over: Partial<SaveData> = {}): SaveData => ({ ...START_SAVE, ...over });

describe('calcReward', () => {
  it('считает монеты за дистанцию с округлением вниз', () => {
    const r = calcReward(862.9, false);
    expect(r.distance).toBe(Math.floor(862.9 * REWARD.coinsPerMeter));
    expect(r.finishBonus).toBe(0);
    expect(r.total).toBe(r.distance);
  });

  it('добавляет бонус за финиш', () => {
    const r = calcReward(TRACK.lengthM, true);
    expect(r.distance).toBe(Math.floor(TRACK.lengthM * REWARD.coinsPerMeter));
    expect(r.finishBonus).toBe(REWARD.finishBonus);
    expect(r.total).toBe(r.distance + REWARD.finishBonus);
  });

  it('отрицательная дистанция считается нулём', () => {
    expect(calcReward(-50, false)).toEqual({ distance: 0, finishBonus: 0, total: 0 });
  });

  it('нулевая дистанция без финиша даёт ноль', () => {
    expect(calcReward(0, false).total).toBe(0);
  });
});

describe('upgradePrice', () => {
  it('возвращает цену перехода с уровня на уровень+1', () => {
    expect(upgradePrice(1)).toBe(UPGRADE_PRICES[0]);
    expect(upgradePrice(4)).toBe(UPGRADE_PRICES[3]);
  });

  it('на максимальном уровне цены нет', () => {
    expect(upgradePrice(TANK.maxLevel)).toBeNull();
  });

  it('вне диапазона и дробные уровни — null', () => {
    expect(upgradePrice(TANK.minLevel - 1)).toBeNull();
    expect(upgradePrice(2.5)).toBeNull();
  });
});

describe('canBuy', () => {
  it('нет монет — купить нельзя', () => {
    expect(canBuy(save({ coins: 0, tankLevel: 1 }))).toBe(false);
  });

  it('монет ровно на покупку — можно', () => {
    expect(canBuy(save({ coins: UPGRADE_PRICES[0], tankLevel: 1 }))).toBe(true);
  });

  it('монет на одну меньше — нельзя', () => {
    expect(canBuy(save({ coins: UPGRADE_PRICES[0] - 1, tankLevel: 1 }))).toBe(false);
  });

  it('максимальный уровень 5/5 — нельзя даже с большим запасом', () => {
    expect(canBuy(save({ coins: 1_000_000, tankLevel: TANK.maxLevel }))).toBe(false);
  });
});

describe('buyUpgrade', () => {
  it('списывает монеты и повышает уровень, не мутируя вход', () => {
    const input = save({ coins: UPGRADE_PRICES[0] + 30, tankLevel: 1, bestDistanceM: 10 });
    const snapshot = { ...input };
    const out = buyUpgrade(input);
    expect(out).toEqual({ coins: 30, tankLevel: 2, bestDistanceM: 10 });
    expect(input).toEqual(snapshot);
  });

  it('монет ровно на покупку — уходит в ноль', () => {
    expect(buyUpgrade(save({ coins: UPGRADE_PRICES[0], tankLevel: 1 }))?.coins).toBe(0);
  });

  it('без монет возвращает null', () => {
    expect(buyUpgrade(save({ coins: 0, tankLevel: 1 }))).toBeNull();
  });

  it('на максимальном уровне возвращает null', () => {
    expect(buyUpgrade(save({ coins: 1_000_000, tankLevel: TANK.maxLevel }))).toBeNull();
  });
});

describe('settleRun', () => {
  it('начисляет награду и не мутирует вход', () => {
    const input = save({ coins: 5, bestDistanceM: 0 });
    const { save: out, result } = settleRun(input, 862, 'fuel');
    const expected = Math.floor(862 * REWARD.coinsPerMeter);
    expect(out.coins).toBe(5 + expected);
    expect(result.reward.total).toBe(expected);
    expect(result.outcome).toBe('fuel');
    expect(input.coins).toBe(5);
  });

  it('финиш: бонус включён в награду и выставлен outcome finish', () => {
    const { save: out, result } = settleRun(save(), TRACK.lengthM + 500, 'finish');
    expect(result.distanceM).toBe(TRACK.lengthM);
    expect(result.reward.finishBonus).toBe(REWARD.finishBonus);
    expect(out.coins).toBe(result.reward.total);
  });

  it('дистанция больше длины трассы прижимается к lengthM', () => {
    const { result } = settleRun(save(), TRACK.lengthM * 3, 'flip');
    expect(result.distanceM).toBe(TRACK.lengthM);
    expect(result.reward.distance).toBe(Math.floor(TRACK.lengthM * REWARD.coinsPerMeter));
  });

  it('отрицательная дистанция становится нулём', () => {
    const { save: out, result } = settleRun(save({ coins: 7 }), -100, 'flip');
    expect(result.distanceM).toBe(0);
    expect(result.reward.total).toBe(0);
    expect(out.coins).toBe(7);
    expect(result.isRecord).toBe(false);
  });

  it('дистанция округляется вниз', () => {
    const { result } = settleRun(save(), 100.9, 'flip');
    expect(result.distanceM).toBe(100);
  });

  it('новый рекорд: isRecord true и bestDistanceM обновляется', () => {
    const { save: out, result } = settleRun(save({ bestDistanceM: 300 }), 301, 'flip');
    expect(result.isRecord).toBe(true);
    expect(out.bestDistanceM).toBe(301);
  });

  it('равный рекорд: isRecord false, рекорд не меняется', () => {
    const { save: out, result } = settleRun(save({ bestDistanceM: 300 }), 300, 'flip');
    expect(result.isRecord).toBe(false);
    expect(out.bestDistanceM).toBe(300);
  });

  it('более слабый заезд не уменьшает рекорд', () => {
    const { save: out } = settleRun(save({ bestDistanceM: 500 }), 100, 'fuel');
    expect(out.bestDistanceM).toBe(500);
  });
});
