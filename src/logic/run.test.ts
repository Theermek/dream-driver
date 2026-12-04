import { describe, expect, it } from 'vitest';
import { RUN_END, TRACK } from '../config';
import { checkRunEnd, normalizeAngleDeg } from './run';
import type { RunSample, RunTimers } from './types';

const ZERO: RunTimers = { flipSec: 0, stallSec: 0 };

const sample = (over: Partial<RunSample> = {}): RunSample => ({
  distanceM: 100,
  fuelL: 10,
  speedMps: 5,
  angleDeg: 0,
  ...over,
});

describe('normalizeAngleDeg', () => {
  it('оставляет углы в диапазоне без изменений', () => {
    expect(normalizeAngleDeg(0)).toBe(0);
    expect(normalizeAngleDeg(90)).toBe(90);
    expect(normalizeAngleDeg(-90)).toBe(-90);
  });

  it('180 остаётся 180, -180 превращается в 180', () => {
    expect(normalizeAngleDeg(180)).toBe(180);
    expect(normalizeAngleDeg(-180)).toBe(180);
  });

  it('сворачивает большие и отрицательные углы', () => {
    expect(normalizeAngleDeg(270)).toBe(-90);
    expect(normalizeAngleDeg(-270)).toBe(90);
    expect(normalizeAngleDeg(720 + 45)).toBe(45);
  });
});

describe('checkRunEnd', () => {
  it('обычный ход: исход null, таймеры нулевые', () => {
    const r = checkRunEnd(ZERO, sample(), 0.1);
    expect(r.outcome).toBeNull();
    expect(r.timers).toEqual(ZERO);
  });

  it('не мутирует входные таймеры', () => {
    const input: RunTimers = { flipSec: 0.5, stallSec: 0.5 };
    checkRunEnd(input, sample({ angleDeg: 180 }), 0.1);
    expect(input).toEqual({ flipSec: 0.5, stallSec: 0.5 });
  });

  it('финиш при distanceM >= lengthM', () => {
    expect(checkRunEnd(ZERO, sample({ distanceM: TRACK.lengthM }), 0.1).outcome).toBe('finish');
  });

  it('финиш важнее переворота и остановки', () => {
    const r = checkRunEnd(
      { flipSec: RUN_END.flipSec, stallSec: RUN_END.stallSec },
      sample({ distanceM: TRACK.lengthM, angleDeg: 180, fuelL: 0, speedMps: 0 }),
      0.1,
    );
    expect(r.outcome).toBe('finish');
  });

  it('переворот копится и срабатывает при достижении flipSec', () => {
    const angle = RUN_END.flipAngleDeg + 1;
    const half = RUN_END.flipSec / 2;
    const first = checkRunEnd(ZERO, sample({ angleDeg: angle }), half);
    expect(first.outcome).toBeNull();
    expect(first.timers.flipSec).toBeCloseTo(half);
    const second = checkRunEnd(first.timers, sample({ angleDeg: angle }), half);
    expect(second.outcome).toBe('flip');
  });

  it('угол ровно на пороге не считается переворотом', () => {
    const r = checkRunEnd(ZERO, sample({ angleDeg: RUN_END.flipAngleDeg }), RUN_END.flipSec);
    expect(r.outcome).toBeNull();
    expect(r.timers.flipSec).toBe(0);
  });

  it('учитывает отрицательный угол (|угол|)', () => {
    const r = checkRunEnd(ZERO, sample({ angleDeg: -(RUN_END.flipAngleDeg + 10) }), RUN_END.flipSec);
    expect(r.outcome).toBe('flip');
  });

  it('угол нормализуется: 360 - 170 = -170 считается переворотом', () => {
    const r = checkRunEnd(ZERO, sample({ angleDeg: 360 - 170 }), RUN_END.flipSec);
    expect(r.outcome).toBe('flip');
  });

  it('возврат на колёса сбрасывает таймер переворота', () => {
    const r = checkRunEnd({ flipSec: 1, stallSec: 0 }, sample({ angleDeg: 0 }), 0.1);
    expect(r.timers.flipSec).toBe(0);
    expect(r.outcome).toBeNull();
  });

  it('прерванный переворот начинает отсчёт заново', () => {
    const angle = RUN_END.flipAngleDeg + 1;
    const a = checkRunEnd(ZERO, sample({ angleDeg: angle }), RUN_END.flipSec / 2);
    const b = checkRunEnd(a.timers, sample({ angleDeg: 0 }), 0.1);
    const c = checkRunEnd(b.timers, sample({ angleDeg: angle }), RUN_END.flipSec / 2);
    expect(c.outcome).toBeNull();
  });

  it('пустой бак и медленно — остановка копится и даёт fuel', () => {
    const stalled = sample({ fuelL: 0, speedMps: 0 });
    const half = RUN_END.stallSec / 2;
    const first = checkRunEnd(ZERO, stalled, half);
    expect(first.outcome).toBeNull();
    const second = checkRunEnd(first.timers, stalled, half);
    expect(second.outcome).toBe('fuel');
  });

  it('пустой бак, но скорость не ниже порога — таймер сбрасывается', () => {
    const r = checkRunEnd(
      { flipSec: 0, stallSec: 1 },
      sample({ fuelL: 0, speedMps: RUN_END.stallSpeedMps }),
      0.1,
    );
    expect(r.timers.stallSec).toBe(0);
    expect(r.outcome).toBeNull();
  });

  it('есть топливо — остановка не копится', () => {
    const r = checkRunEnd(ZERO, sample({ fuelL: 0.1, speedMps: 0 }), 0.1);
    expect(r.timers.stallSec).toBe(0);
    expect(r.outcome).toBeNull();
  });

  it('переворот важнее остановки по топливу', () => {
    const r = checkRunEnd(
      { flipSec: RUN_END.flipSec, stallSec: RUN_END.stallSec },
      sample({ angleDeg: 180, fuelL: 0, speedMps: 0 }),
      0.1,
    );
    expect(r.outcome).toBe('flip');
  });
});
