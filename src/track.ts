import { CONFIG } from './config.ts';

export type Point = { x: number; z: number };
export type Surface = 'snow' | 'ice' | 'compacted' | 'deep';
export const TAU = Math.PI * 2;
export const SAMPLES = 360;

export function center(t: number): Point {
  return { x: 150 * Math.cos(t), z: 105 * Math.sin(t) + 12 * Math.sin(3 * t) };
}
export function tangent(t: number): Point {
  const a = center(t - 0.001), b = center(t + 0.001);
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
}
export function surfaceAt(t: number): Surface {
  const normalized = ((t % TAU) + TAU) % TAU;
  return normalized > 0.65 && normalized < 1.75 ? 'ice' : 'snow';
}
const samples = Array.from({ length: SAMPLES }, (_, i) => center(i / SAMPLES * TAU));

export function nearest(x: number, z: number) {
  let best = Infinity, index = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const p = samples[i];
    const distance = (x - p.x) ** 2 + (z - p.z) ** 2;
    if (distance < best) { best = distance; index = i; }
  }
  // Project onto adjacent segments to avoid quantized recovery positions.
  let projected = samples[index], progress = index;
  best = Infinity;
  for (const segment of [(index + SAMPLES - 1) % SAMPLES, index]) {
    const a = samples[segment], b = samples[(segment + 1) % SAMPLES];
    const dx = b.x - a.x, dz = b.z - a.z;
    const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const p = { x: a.x + u * dx, z: a.z + u * dz };
    const dist = (x - p.x) ** 2 + (z - p.z) ** 2;
    if (dist < best) { best = dist; projected = p; progress = segment + u; }
  }
  const t = (progress % SAMPLES) / SAMPLES * TAU;
  return { ...projected, t, distance: Math.sqrt(best), direction: tangent(t), surface: distanceSurface(t, Math.sqrt(best)) };
}

export function distanceSurface(t: number, distance: number): Surface {
  if (distance > CONFIG.roadWidth) return 'deep';
  if (surfaceAt(t) === 'ice') return 'ice';
  if (distance > 6 && distance < 8) return 'compacted';
  return 'snow';
}

export function spawnAt(t: number) {
  const p = center(t), d = tangent(t);
  return { ...p, yaw: Math.atan2(d.x, d.z) };
}

export const start = spawnAt(0);
export const safeRadius = CONFIG.roadWidth;
