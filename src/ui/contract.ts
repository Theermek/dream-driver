// Контракт HTML-оверлея (меню, HUD, итоги, гараж). Реализация — createUi в src/ui/index.ts (шаг 3b).
// UI ничего не считает: все значения приходят готовыми, действия уходят через колбэки.
import type { InputState, RewardBreakdown, RunOutcome } from '../logic/types';

export interface MenuView {
  bestDistanceM: number;
}

export interface MenuHandlers {
  onStart(): void;
  onReset(): void;
}

export interface HudState {
  /** 0..100. */
  fuelPercent: number;
  /** Подсветка шкалы и процента цветом --c-danger. */
  lowFuel: boolean;
  distanceM: number;
  trackLengthM: number;
  /** Текущий баланс монет. */
  coins: number;
}

export interface ResultsView {
  outcome: RunOutcome;
  distanceM: number;
  /** Рекорд с учётом этого заезда. */
  bestDistanceM: number;
  isRecord: boolean;
  reward: RewardBreakdown;
}

export interface ResultsHandlers {
  onGarage(): void;
  onRetry(): void;
}

export interface GarageView {
  coins: number;
  level: number;
  maxLevel: number;
  currentCapacityL: number;
  /** null на максимальном уровне. */
  nextCapacityL: number | null;
  /** null на максимальном уровне. */
  price: number | null;
  canBuy: boolean;
  /** Сколько монет не хватает; 0, если хватает или уровень максимальный. */
  shortfall: number;
}

export interface GarageHandlers {
  onBuy(): void;
  onRace(): void;
}

export interface Ui {
  /** Каждый show* скрывает остальные экраны. Повторный вызов перерисовывает экран с новыми данными. */
  showMenu(view: MenuView, handlers: MenuHandlers): void;
  /** HUD заезда и экранные кнопки «Газ»/«Тормоз» (кнопки — только на touch-устройствах). */
  showHud(state: HudState): void;
  /** Обновляет HUD без пересоздания DOM; вызывается каждый кадр. */
  updateHud(state: HudState): void;
  showResults(view: ResultsView, handlers: ResultsHandlers): void;
  showGarage(view: GarageView, handlers: GarageHandlers): void;
  /** Плашка «Поверни телефон» поверх всего. */
  setRotateHint(visible: boolean): void;
  /** Подписка на экранные кнопки; вызывается при каждом изменении. Возвращает отписку. */
  onInput(cb: (input: InputState) => void): () => void;
  hideAll(): void;
}

/** Сигнатура фабрики из src/ui/index.ts. */
export type CreateUi = (root: HTMLElement) => Ui;
