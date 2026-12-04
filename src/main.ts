import Phaser from 'phaser';
import './ui/tokens.css';
import { VIEW } from './config';
import { RACE_EVENTS } from './scenes/contract';
import { RaceScene } from './scenes/RaceScene';

const sky = getComputedStyle(document.documentElement).getPropertyValue('--scene-sky').trim();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW.width,
  height: VIEW.height,
  backgroundColor: sky,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'matter' },
  scene: [RaceScene],
});

// Шаг 3c: заезд стартует сразу, итог пишется в консоль. Игровой цикл — шаг 4.
game.events.once(Phaser.Core.Events.READY, () => {
  const race = game.scene.getScenes(true)[0];
  race.events.on(RACE_EVENTS.end, (end: unknown) => console.log('[race] end', end));
});
