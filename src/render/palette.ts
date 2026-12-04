// Цвета сцены из CSS-переменных --scene-* (tokens.css) — единственный источник HEX.

const NAMES = [
  'sky',
  'sky-horizon',
  'stars',
  'moon',
  'hills-far',
  'ground',
  'ground-edge',
  'car-body',
  'car-cabin',
  'car-window',
  'wheel',
  'wheel-hub',
  'crate',
  'crate-edge',
  'flag',
  'flag-pole',
] as const;

type SceneColorName = (typeof NAMES)[number];

/** Цвета как числа 0xRRGGBB для Phaser Graphics. */
export type ScenePalette = Record<SceneColorName, number>;

export function readScenePalette(root: Element = document.documentElement): ScenePalette {
  const style = getComputedStyle(root);
  const palette = {} as ScenePalette;
  for (const name of NAMES) {
    const hex = style.getPropertyValue(`--scene-${name}`).trim().replace('#', '');
    palette[name] = parseInt(hex, 16);
  }
  return palette;
}
