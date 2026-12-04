// Все числа баланса и физики. Сцены и UI берут значения только отсюда.
// Значения в PHYSICS и FUEL — стартовые, подбираются на шагах 3c и 5.

/** Размер игрового мира в пикселях (Phaser Scale.FIT). */
export const VIEW = {
  width: 1280,
  height: 720,
} as const;

/**
 * Трасса: длина в метрах, рельеф и препятствия. Координаты — метры мира, y вверх.
 * Холмы и ящики (xM) — в координатах мира от x=0. Дистанция в HUD и флаг финиша
 * отсчитываются от старта машины: флаг стоит в мире на startXM + lengthM.
 */
export const TRACK = {
  lengthM: 1500,
  /** Пикселей на метр: 1500 м ≈ 12 000 px ≈ 9–10 экранов. */
  pxPerMeter: 8,
  /** Шаг ломаной рельефа. */
  segmentM: 5,
  /** Ровные участки у старта и финиша. */
  flatStartM: 70,
  flatFinishM: 120,
  /** Плавный переход между ровными участками и холмами. */
  rampM: 40,
  /** Мировая y (px) для высоты рельефа 0. */
  baseYPx: 520,
  /** Толщина статических сегментов земли (px). */
  groundThicknessPx: 40,
  /** Нахлёст соседних сегментов земли, чтобы колёса не цеплялись за стыки (px). */
  segmentOverlapPx: 1,
  /** Насколько глубоко под baseYPx рисуется земля и простирается мир (px). */
  depthBelowPx: 1440,
  /** Высота мира над baseYPx для камеры и стен по краям (px). */
  heightAbovePx: 1440,
  /** Старт машины: x (м) и высота над землёй (px). */
  startXM: 50,
  startDropPx: 60,
  /** Рельеф — сумма синусоид: амплитуда (м) и длина волны (м). */
  hills: [
    { amplitudeM: 9, wavelengthM: 260 },
    { amplitudeM: 4, wavelengthM: 95 },
    { amplitudeM: 1.5, wavelengthM: 37 },
  ],
  /** Ящики: позиция по x (м) и высота стопки. */
  crates: [
    { xM: 160, stack: 1 },
    { xM: 300, stack: 2 },
    { xM: 470, stack: 1 },
    { xM: 620, stack: 2 },
    { xM: 780, stack: 1 },
    { xM: 930, stack: 3 },
    { xM: 1080, stack: 1 },
    { xM: 1220, stack: 2 },
    { xM: 1380, stack: 1 },
  ],
  crateSizeM: 3,
} as const;

/** Бак: ёмкость по уровням (индекс 0 = уровень 1). */
export const TANK = {
  capacityL: [25, 40, 55, 70, 85],
  minLevel: 1,
  maxLevel: 5,
} as const;

/** Цена покупки уровня: индекс 0 — переход 1→2, индекс 3 — переход 4→5. */
export const UPGRADE_PRICES = [100, 250, 400, 600] as const;

export const FUEL = {
  /** Расход при нажатом газе, литров в секунду. */
  burnLPerSecGas: 1.4,
  /** HUD подсвечивает топливо как «мало» при этом проценте и ниже. */
  lowPercent: 25,
} as const;

export const REWARD = {
  /** Монет за метр: 1 монета за 10 м (862 м → 86). */
  coinsPerMeter: 0.1,
  finishBonus: 100,
} as const;

/** Условия окончания заезда (кроме финиша: x ≥ TRACK.lengthM). */
export const RUN_END = {
  /** Машина считается перевёрнутой, если |угол| больше этого значения. */
  flipAngleDeg: 110,
  flipSec: 1.5,
  /** Бак пуст и скорость ниже порога — заезд кончается через stallSec. */
  stallSpeedMps: 0.5,
  stallSec: 1.5,
} as const;

export const START_SAVE = {
  coins: 0,
  tankLevel: 1,
  bestDistanceM: 0,
} as const;

export const STORAGE_KEY = 'dream-driver/save/v1';

/** Параметры Matter.js в пикселях и единицах Matter. Подбираются на шаге 3c. */
export const PHYSICS = {
  gravityY: 1,
  car: {
    chassisW: 112,
    chassisH: 28,
    cabinW: 56,
    cabinH: 24,
    chassisDensity: 0.002,
    wheelRadius: 20,
    wheelOffsetX: 38,
    wheelOffsetY: 26,
    wheelFriction: 0.9,
    wheelDensity: 0.003,
    suspensionStiffness: 0.25,
    suspensionDamping: 0.15,
    /** Целевая угловая скорость колёс при газе (рад/шаг). */
    motorSpeed: 0.45,
    /** Насколько быстро колесо разгоняется к motorSpeed (0..1 за шаг). */
    motorAccel: 0.08,
    /** Доля motorSpeed при тормозе/заднем ходе. */
    reverseFactor: 0.6,
    /** Угловой импульс корпуса в воздухе при газе/тормозе (рад/шаг) и предел угловой скорости. */
    airTiltSpeed: 0.0025,
    airTiltMax: 0.06,
    /** Колесо касается земли, если зазор меньше этого (px). */
    groundedTolerancePx: 6,
  },
  /**
   * Категории столкновений Matter. Корпус не задевает ящики; колесо при ударе «таранит» ящик:
   * тот отлетает и дальше сталкивается только с землёй и другими ящиками (не копится кучей перед машиной).
   */
  categories: { world: 0x0001, crate: 0x0002, car: 0x0004 },
  /** Таран: скорость ящика = скорость машины * kickFactor, плюс подброс вверх (px/шаг). */
  crateKickFactor: 1.3,
  crateKickUp: 4,
  /** Каждый удар по ящику оставляет машине эту долю скорости. */
  crateHitSlowdown: 0.85,
  crateDensity: 0.0003,
  crateFriction: 0.3,
  groundFriction: 0.9,
  /** Камера: доля экрана слева от машины и плавность следования. */
  cameraOffsetX: 0.3,
  cameraLerp: 0.1,
} as const;

/** Декорации сцены: позиции и размеры в px экрана. */
export const SCENE_DECOR = {
  starsCount: 40,
  starsMaxY: 320,
  starRadius: [1, 2.2],
  starsSeed: 'dream-driver',
  moon: { x: 1040, y: 200, r: 38, biteDx: 16, biteDy: -12 },
  /** Дальние холмы: высота над baseYPx, амплитуда, длина волны, параллакс. */
  farHills: { topOffsetPx: 140, amplitudePx: 40, wavelengthPx: 900, scrollFactor: 0.3 },
  groundEdgeWidth: 4,
  crateEdgeWidth: 3,
  flag: { poleHeight: 100, poleWidth: 4, clothW: 46, clothH: 30 },
  /** Колесо: диск (доля радиуса), метка вращения на диске (смещение и радиус — доли диска). */
  car: { windowInset: 8, hubRatio: 0.38, cabinOffsetX: -6, markOffset: 0.5, markRatio: 0.35 },
} as const;

/** Игровой цикл: сколько сцена «оседает» за меню, прежде чем встать на паузу. */
export const FLOW = {
  menuSettleMs: 700,
} as const;

/** Клавиши (имена Phaser.Input.Keyboard.KeyCodes). */
export const CONTROLS = {
  gas: ['RIGHT', 'D'],
  brake: ['LEFT', 'A'],
  restart: ['R'],
  start: ['SPACE', 'ENTER'],
} as const;
