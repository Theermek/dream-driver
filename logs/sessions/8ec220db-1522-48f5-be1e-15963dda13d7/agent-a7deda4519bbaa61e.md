# Субагент agent-a7deda4519bbaa61e

Тип: general-purpose · задача: Step 3a: logic + tests · модель: haiku · effort: low

Начало: 2026-12-04 19:34:47 (UTC+6) · конец: 2026-12-04 19:35:47 (UTC+6)

## 2026-12-04 19:34:47 (UTC+6) · Пользователь

~~~~text
Рабочая папка: [REDACTED:home]/WebstormProjects/dream-driver (Vite + TypeScript + Vitest, браузерная игра).

1. Цель: реализовать чистые функции игровой логики по готовым сигнатурам-заглушкам и покрыть каждую функцию unit-тестами на Vitest.

2. Прочитай:
- src/config.ts — все числа (TANK, UPGRADE_PRICES, FUEL, REWARD, RUN_END, START_SAVE, STORAGE_KEY, TRACK.lengthM). Числа в коде логики и тестах НЕ хардкодь в реализации — бери из config. В тестах можно сверять с конкретными ожидаемыми значениями, вычисленными из config.
- src/logic/types.ts — типы.
- src/logic/economy.ts, src/logic/fuel.ts, src/logic/run.ts, src/logic/save.ts — заглушки; JSDoc у каждой функции и есть спецификация поведения.
- CLAUDE.md — правила (logic без Phaser и DOM).

3. Зона владения: менять/создавать ТОЛЬКО
- src/logic/economy.ts, src/logic/fuel.ts, src/logic/run.ts, src/logic/save.ts
- src/logic/economy.test.ts, src/logic/fuel.test.ts, src/logic/run.test.ts, src/logic/save.test.ts
Нельзя трогать: src/config.ts, src/logic/types.ts, src/logic/track.ts, src/ui/**, src/scenes/**, src/main.ts, package.json, любые другие файлы. Не добавляй зависимости. Не делай git commit/add. Сигнатуры (имена, параметры, типы возврата) не меняй, только убери подчёркивания у имён параметров.

4. Контракт (кратко, детали — в JSDoc заглушек):
- economy: calcReward(distanceM, finished): RewardBreakdown; upgradePrice(level): number|null; canBuy(save): boolean; buyUpgrade(save): SaveData|null (не мутирует); settleRun(save, distanceM, outcome): {save, result} — distance прижимается к [0, TRACK.lengthM] и floor, награда начисляется, рекорд обновляется, isRecord = distance > прежнего bestDistanceM; finished = outcome === 'finish'.
- fuel: tankCapacity(level) с прижатием уровня к границам; burnFuel(fuelL, dtSec, gas) >= 0; fuelPercent(fuelL, capacityL) 0..100 floor, capacity<=0 → 0; isLowFuel(percent) = percent <= FUEL.lowPercent.
- run: normalizeAngleDeg(deg) в (-180, 180]; checkRunEnd(timers, sample, dtSec) — приоритет finish → flip → fuel, таймеры накапливаются только при непрерывном условии и сбрасываются в 0 иначе, вход не мутируется.
- save: defaultSave(); loadSave(storage) — нет записи/битый JSON/не объект → default, каждое неверное поле заменяется дефолтным (coins и bestDistanceM — конечные числа >= 0; tankLevel — целое в [TANK.minLevel, TANK.maxLevel]); исключения storage глотаются; writeSave глотает исключения; resetSave удаляет ключ и возвращает default. В тестах используй простой in-memory объект с методами getItem/setItem/removeItem.
Обязательные граничные случаи в тестах: 0 монет, монет ровно на покупку, максимальный уровень 5/5, пустой бак, отрицательная дистанция, дистанция больше длины трассы, новый рекорд и равный рекорд, сброс таймера flip при возврате на колёса, битый JSON, исключение storage.

5. Критерий готовности: `npx vitest run src/logic/economy.test.ts src/logic/fuel.test.ts src/logic/run.test.ts src/logic/save.test.ts` зелёный и `npm run typecheck` без ошибок в твоих файлах. Параллельно другой исполнитель работает над src/scenes и src/logic/track.ts, а третий над src/ui — если tsc ругается только на их файлы, игнорируй и упомяни в отчёте.

6. Отчёт: 5–10 строк — что сделано, количество тестов, принятые решения по неоднозначностям, что осталось.
~~~~

### 2026-12-04 19:34:48 (UTC+6) · → Bash

~~~~json
{
 "command": "cat src/config.ts src/logic/types.ts src/logic/economy.ts src/logic/fuel.ts src/logic/run.ts src/logic/save.ts && ls src/logic && cat package.json && ls vitest.config.* vite.config.* 2>/dev/null",
 "description": "Read config, types, stubs and package setup"
}
~~~~

### 2026-12-04 19:34:49 (UTC+6) · ↳ результат инструмента

~~~~text
Exit code 1
// Все числа баланса и физики. Сцены и UI берут значения только отсюда.
// Значения в PHYSICS и FUEL — стартовые, подбираются на шагах 3c и 5.

/** Размер игрового мира в пикселях (Phaser Scale.FIT). */
export const VIEW = {
  width: 1280,
  height: 720,
} as const;

/** Трасса: длина в метрах, рельеф и препятствия. Координаты — метры, y вверх. */
export const TRACK = {
  lengthM: 1500,
  /** Пикселей на метр: 1500 м ≈ 12 000 px ≈ 9–10 экранов. */
  pxPerMeter: 8,
  /** Шаг ломаной рельефа. */
  segmentM: 5,
  /** Ровные участки у старта и финиша. */
  flatStartM: 40,
  flatFinishM: 60,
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
  crateSizeM: 4,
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
  /** Расход при нажатом газе,
… [обрезано: ещё 8585 символов]
~~~~

### 2026-12-04 19:34:51 (UTC+6) · → Bash

~~~~json
{
 "command": "ls src/logic && ls vite* vitest* tsconfig* 2>/dev/null; cat tsconfig.json; ls node_modules/.bin | grep -E \"vitest|tsc\"",
 "description": "List logic files and tooling config"
}
~~~~

### 2026-12-04 19:34:51 (UTC+6) · ↳ результат инструмента

~~~~text
economy.ts
fuel.ts
run.ts
save.ts
track.ts
types.ts
(eval):1: no matches found: vitest*
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noEmit": true,
    "types": ["vite/client"]
  },
  "include": ["src", "vite.config.ts"]
}
tsc
vitest
~~~~

### 2026-12-04 19:35:14 (UTC+6) · → Bash

~~~~json
{
 "command": "cd [REDACTED:home]/WebstormProjects/dream-driver/src/logic && cat > economy.ts <<'EOF'\n// Экономика: награда за заезд, цены и покупка улучшения бака.\nimport { REWARD, TANK, TRACK, UPGRADE_PRICES } from '../config';\nimport type { RewardBreakdown, RunOutcome, RunResult, SaveData } from './types';\n\n/** Награда: floor(distanceM * REWARD.coinsPerMeter) + REWARD.finishBonus при финише. distanceM < 0 считается 0. */\nexport function calcReward(distanceM: number, finished: boolean): RewardBreakdown {\n  const meters = Math.max(0, distanceM);\n  const distance = Math.floor(meters * REWARD.coinsPerMeter);\n  const finishBonus = finished ? REWARD.finishBonus : 0;\n  return { distance, finishBonus, total: distance + finishBonus };\n}\n\n/** Цена перехода с уровня level на level+1; null, если level уже максимальный. */\nexport function upgradePrice(level: number): number | null {\n  if (!Number.isInteger(level) || level < TANK.minLevel || level >= TANK.maxLevel) {\n    return null;\n  }\n  return UPGRADE_PRICES[level - TANK.minLevel] ?? null;\n}\n\n/** Уровень не максимальный и монет хватает на upgradePrice. */\nexport function canBuy(save: SaveData): boolean {\n  const price = upgradePrice(save.tankLevel);\n  return price !== null && save.coins >= price;\n}\n\n/** Новый SaveData после покупки (монеты списаны, уровень +1) или null, если купить нельзя. Не мутирует вход. */\nexport function buyUpgrade(save: SaveData): SaveData | null {\n  if (!canBuy(save)) {\n    return
… [обрезано: ещё 6437 символов]
~~~~

### 2026-12-04 19:35:14 (UTC+6) · ↳ результат инструмента

~~~~text
ok
~~~~

### 2026-12-04 19:35:42 (UTC+6) · → Bash

~~~~json
{
 "command": "cd [REDACTED:home]/WebstormProjects/dream-driver/src/logic && cat > economy.test.ts <<'EOF'\nimport { describe, expect, it } from 'vitest';\nimport { REWARD, START_SAVE, TANK, TRACK, UPGRADE_PRICES } from '../config';\nimport { buyUpgrade, calcReward, canBuy, settleRun, upgradePrice } from './economy';\nimport type { SaveData } from './types';\n\nconst save = (over: Partial<SaveData> = {}): SaveData => ({ ...START_SAVE, ...over });\n\ndescribe('calcReward', () => {\n  it('считает монеты за дистанцию с округлением вниз', () => {\n    const r = calcReward(862.9, false);\n    expect(r.distance).toBe(Math.floor(862.9 * REWARD.coinsPerMeter));\n    expect(r.finishBonus).toBe(0);\n    expect(r.total).toBe(r.distance);\n  });\n\n  it('добавляет бонус за финиш', () => {\n    const r = calcReward(TRACK.lengthM, true);\n    expect(r.distance).toBe(Math.floor(TRACK.lengthM * REWARD.coinsPerMeter));\n    expect(r.finishBonus).toBe(REWARD.finishBonus);\n    expect(r.total).toBe(r.distance + REWARD.finishBonus);\n  });\n\n  it('отрицательная дистанция считается нулём', () => {\n    expect(calcReward(-50, false)).toEqual({ distance: 0, finishBonus: 0, total: 0 });\n  });\n\n  it('нулевая дистанция без финиша даёт ноль', () => {\n    expect(calcReward(0, false).total).toBe(0);\n  });\n});\n\ndescribe('upgradePrice', () => {\n  it('возвращает цену перехода с уровня на уровень+1', () => {\n    expect(upgradePrice(1)).toBe(UPGRADE_PRICES[0]);\n    expect(upgradePrice(4)).toBe(UPG
… [обрезано: ещё 16130 символов]
~~~~

### 2026-12-04 19:35:43 (UTC+6) · ↳ результат инструмента

~~~~text
 RUN  v4.1.12 [REDACTED:home]/WebstormProjects/dream-driver


 Test Files  4 passed (4)
      Tests  72 passed (72)
   Start at  19:35:42
   Duration  112ms (transform 130ms, setup 0ms, import 160ms, tests 14ms, environment 0ms)
~~~~

### 2026-12-04 19:35:47 (UTC+6) · → SubagentHandback

~~~~json
{
 "message": "Готово: логика экономики, топлива, условий окончания заезда и сохранения реализована, покрыта тестами. Коммитов и add не делал.\n\n- Реализация: src/logic/economy.ts, fuel.ts, run.ts, save.ts (сигнатуры не менял, убрал подчёркивания у параметров). Все числа берутся из src/config.ts. Без Phaser и DOM.\n- Тесты: economy.test.ts, fuel.test.ts, run.test.ts, save.test.ts. Всего 72, все зелёные (`npx vitest run` на четырёх файлах).\n- `npx tsc --noEmit` проходит без ошибок, во всём проекте (включая track.ts, scenes, ui, которые сейчас тоже чистые).\n- Решения по неоднозначностям:\n  - checkRunEnd: таймеры flip и fuel считаются всегда, а приоритет finish > flip > fuel влияет только на outcome. Так состояние таймеров не зависит от приоритета.\n  - Отрицательный dtSec трактуется как 0. NaN в distanceM в settleRun даёт 0.\n  - upgradePrice: для уровня ниже minLevel, выше/равного maxLevel и для дробных уровней возвращает null.\n  - tankCapacity: дробный уровень округляется вниз, NaN трактуется как minLevel.\n  - fuelPercent считается как floor(fuelL*100/capacityL), чтобы не терять точность на делении.\n  - loadSave: JSON-массив и примитивы считаются невалидными и дают defaultSave.\n  - writeSave пишет только три поля SaveData, лишние поля отбрасываются.\n- Осталось: коммит по решению пользователя (CLAUDE.md требует подтверждения), ревью при необходимости."
}
~~~~

### 2026-12-04 19:35:47 (UTC+6) · ↳ результат инструмента

~~~~text
{"success":true,"message":"Report delivered to your caller."}
~~~~
