import { CONFIG } from './config.ts';
import { nearest } from './track.ts';

// Low-amplitude packed-snow undulations, shared by the road and visual suspension.
export function roadHeight(x: number, z: number, distance = nearest(x, z).distance) {
  const fade = Math.max(0, Math.min(1, (CONFIG.boundary + 1 - distance) / 4));
  const wave = 0.16 + 0.075 * Math.sin(x * 0.24 + z * 0.13)
    + 0.055 * Math.sin(z * 0.37 - x * 0.08);
  return (0.055 + wave) * fade;
}
