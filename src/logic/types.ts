// Общие типы правил игры. Без зависимостей от Phaser и DOM.

/** Прогресс игрока, хранится в localStorage. */
export interface SaveData {
  coins: number;
  /** Уровень бака, TANK.minLevel..TANK.maxLevel. */
  tankLevel: number;
  bestDistanceM: number;
}

export type RunOutcome = 'finish' | 'fuel' | 'flip';

/** Награда за заезд с разбивкой для экрана итогов. */
export interface RewardBreakdown {
  /** Монеты за дистанцию: floor(distanceM * REWARD.coinsPerMeter). */
  distance: number;
  /** REWARD.finishBonus при финише, иначе 0. */
  finishBonus: number;
  total: number;
}

export interface RunResult {
  /** Округлённая вниз дистанция, не больше TRACK.lengthM. */
  distanceM: number;
  outcome: RunOutcome;
  reward: RewardBreakdown;
  /** Дистанция строго больше прежнего рекорда. */
  isRecord: boolean;
}

/** Состояние кнопок управления (клавиатура или экранные кнопки). */
export interface InputState {
  gas: boolean;
  brake: boolean;
}

/** Срез состояния машины за кадр — вход для checkRunEnd. */
export interface RunSample {
  /** Пройденная дистанция от старта, м. */
  distanceM: number;
  fuelL: number;
  /** Модуль скорости машины, м/с. */
  speedMps: number;
  /** Угол корпуса в градусах, любой (нормализуется внутри). 0 — колёсами вниз. */
  angleDeg: number;
}

/** Накопленные таймеры окончания заезда. Начальное значение — { flipSec: 0, stallSec: 0 }. */
export interface RunTimers {
  flipSec: number;
  stallSec: number;
}

/** Точка в метрах: x вправо от старта, y вверх. */
export interface Vec2M {
  x: number;
  y: number;
}

export interface CrateSpec {
  xM: number;
  stack: number;
}

/** Геометрия трассы в метрах. Сцена переводит в пиксели через TRACK.pxPerMeter. */
export interface TrackData {
  /** Ломаная рельефа слева направо, от x=0 до x=lengthM+flatFinishM. */
  points: Vec2M[];
  crates: CrateSpec[];
  finishM: number;
}

/** Хранилище с API как у localStorage, чтобы save.ts тестировался без браузера. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
