// Контракт между сценой заезда (шаг 3c) и игровым циклом (шаг 4).
import type { InputState, RunOutcome } from '../logic/types';

export const RACE_SCENE_KEY = 'race';

/** Данные для scene.start(RACE_SCENE_KEY, data). */
export interface RaceStartData {
  tankLevel: number;
}

/** Состояние заезда, которое сцена отдаёт каждый кадр через событие RACE_EVENTS.tick. */
export interface RaceTick {
  distanceM: number;
  fuelL: number;
  capacityL: number;
}

/** Событие RACE_EVENTS.end, отправляется один раз за заезд. */
export interface RaceEnd {
  distanceM: number;
  outcome: RunOutcome;
}

/** События на scene.events. */
export const RACE_EVENTS = {
  tick: 'race:tick',
  end: 'race:end',
} as const;

/** Методы сцены, которые вызывает игровой цикл. */
export interface RaceSceneApi {
  /** Экранные кнопки; объединяются с клавиатурой через OR. */
  setTouchInput(input: InputState): void;
}
