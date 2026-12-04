import Phaser from 'phaser';
import './ui/tokens.css';

const GAME_WIDTH = 1280;
const GAME_HEIGHT = 720;

const sky = getComputedStyle(document.documentElement).getPropertyValue('--scene-sky').trim();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: sky,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'matter' },
});
