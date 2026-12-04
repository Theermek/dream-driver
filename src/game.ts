// Игровой цикл: меню → заезд → итоги → гараж. Связывает сцену, UI, правила и сохранение.
import Phaser from 'phaser';
import { CONTROLS, FLOW, TANK, TRACK, VIEW } from './config';
import { buyUpgrade, canBuy, settleRun, upgradePrice } from './logic/economy';
import { fuelPercent, isLowFuel, tankCapacity } from './logic/fuel';
import { loadSave, resetSave, writeSave } from './logic/save';
import type { KeyValueStorage, SaveData } from './logic/types';
import { RACE_EVENTS, RACE_SCENE_KEY, type RaceEnd, type RaceTick } from './scenes/contract';
import { RaceScene } from './scenes/RaceScene';
import type { GarageView } from './ui/contract';
import { createUi } from './ui';

/** localStorage, если доступен; иначе хранилище в памяти (приватный режим, запрет cookies). */
function pickStorage(): KeyValueStorage {
  try {
    const probe = '__dd_probe__';
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    const mem = new Map<string, string>();
    return {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => void mem.set(k, v),
      removeItem: (k) => void mem.delete(k),
    };
  }
}

function garageView(save: SaveData): GarageView {
  const price = upgradePrice(save.tankLevel);
  const atMax = price === null;
  return {
    coins: save.coins,
    level: save.tankLevel,
    maxLevel: TANK.maxLevel,
    currentCapacityL: tankCapacity(save.tankLevel),
    nextCapacityL: atMax ? null : tankCapacity(save.tankLevel + 1),
    price,
    canBuy: canBuy(save),
    shortfall: atMax ? 0 : Math.max(0, price - save.coins),
  };
}

export function startGame(): void {
  const storage = pickStorage();
  let save = loadSave(storage);
  let screen: 'menu' | 'race' | 'results' | 'garage' = 'menu';

  const uiRoot = document.getElementById('ui');
  if (!uiRoot) throw new Error('#ui container is missing');
  const ui = createUi(uiRoot);

  const sky = getComputedStyle(document.documentElement).getPropertyValue('--scene-sky').trim();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW.width,
    height: VIEW.height,
    backgroundColor: sky,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'matter' },
  });

  let race: RaceScene | null = null;

  const showMenu = (): void => {
    screen = 'menu';
    ui.showMenu(
      { bestDistanceM: save.bestDistanceM },
      {
        onStart: startRace,
        onReset: () => {
          save = resetSave(storage);
          showMenu();
        },
      },
    );
  };

  const showGarage = (): void => {
    screen = 'garage';
    ui.showGarage(garageView(save), {
      onBuy: () => {
        const next = buyUpgrade(save);
        if (!next) return;
        save = next;
        writeSave(storage, save);
        showGarage();
      },
      onRace: startRace,
    });
  };

  function startRace(): void {
    if (!race) return;
    screen = 'race';
    ui.showHud({
      fuelPercent: 100,
      lowFuel: false,
      distanceM: 0,
      trackLengthM: TRACK.lengthM,
      coins: save.coins,
    });
    race.scene.restart({ tankLevel: save.tankLevel });
  }

  const onTick = (t: RaceTick): void => {
    if (screen !== 'race') return;
    const pct = fuelPercent(t.fuelL, t.capacityL);
    ui.updateHud({
      fuelPercent: pct,
      lowFuel: isLowFuel(pct),
      distanceM: Math.min(TRACK.lengthM, Math.floor(t.distanceM)),
      trackLengthM: TRACK.lengthM,
      coins: save.coins,
    });
  };

  const onEnd = (end: RaceEnd): void => {
    if (screen !== 'race') return;
    const settled = settleRun(save, end.distanceM, end.outcome);
    save = settled.save;
    writeSave(storage, save);
    screen = 'results';
    const { result } = settled;
    ui.showResults(
      {
        outcome: result.outcome,
        distanceM: result.distanceM,
        bestDistanceM: save.bestDistanceM,
        isRecord: result.isRecord,
        reward: result.reward,
      },
      { onGarage: showGarage, onRetry: startRace },
    );
  };

  game.events.once(Phaser.Core.Events.READY, () => {
    race = game.scene.add(RACE_SCENE_KEY, RaceScene, true, { tankLevel: save.tankLevel }) as RaceScene;
    race.events.on(RACE_EVENTS.tick, onTick);
    race.events.on(RACE_EVENTS.end, onEnd);
    // scene.add с autoStart создаёт сцену синхронно, поэтому таймер ставится сразу.
    // За меню машина успевает встать на землю, затем сцена замирает как фон.
    race.time.delayedCall(FLOW.menuSettleMs, () => {
      if (screen === 'menu') race?.scene.pause();
    });
    ui.onInput((input) => race?.setTouchInput(input));
    showMenu();
  });

  // Space/Enter в меню — старт заезда.
  const startKeys: readonly string[] = CONTROLS.start;
  window.addEventListener('keydown', (e) => {
    if (screen === 'menu' && startKeys.includes(e.code.toUpperCase())) {
      e.preventDefault();
      startRace();
    }
  });

  // Телефон в портретной ориентации — просим повернуть.
  const portrait = window.matchMedia('(orientation: portrait)');
  const coarse = window.matchMedia('(pointer: coarse)');
  // Пока видна плашка, заезд стоит на паузе, чтобы топливо не тратилось.
  const updateRotate = (): void => {
    const blocked = portrait.matches && coarse.matches;
    ui.setRotateHint(blocked);
    if (screen !== 'race' || !race) return;
    if (blocked) race.scene.pause();
    else race.scene.resume();
  };
  portrait.addEventListener('change', updateRotate);
  coarse.addEventListener('change', updateRotate);
  updateRotate();
}
