import Phaser from 'phaser';
import './ui/tokens.css';
import { VIEW } from './config';

const sky = getComputedStyle(document.documentElement).getPropertyValue('--scene-sky').trim();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW.width,
  height: VIEW.height,
  backgroundColor: sky,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'matter' },
});
