import { CONFIG } from './config.ts';
import { center, nearest, tangent, SAMPLES, TAU, type Point } from './track.ts';

export type Direction = 1 | -1;
export const gateCount = 24;
// Half-width includes both deep shoulders. Allow for the sampled road edges.
export const gateWidth = CONFIG.boundary + .1;
const interval = TAU / gateCount;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Measure distance along the actual ribbon, including its unequal-radius bends.
const metres = [0];
for (let i = 1; i <= SAMPLES; i++) {
  const a = center((i-1)*TAU/SAMPLES), b = center(i*TAU/SAMPLES);
  metres.push(metres[i-1] + Math.hypot(b.x-a.x,b.z-a.z));
}
export const length = metres[SAMPLES];
function distance(t: number) {
  const index = t/TAU*SAMPLES, i = Math.floor(index);
  return i >= SAMPLES ? length : metres[i] + (index-i)*(metres[i+1]-metres[i]);
}

export function crossing(from: Point, to: Point, angle: number, dir: Direction) {
  if (Math.abs(angle) >= TAU - 1e-9) angle = 0;
  const p = center(angle), d = tangent(angle);
  const side = (v: Point) => dir*((v.x-p.x)*d.x + (v.z-p.z)*d.z);
  const a = side(from), b = side(to);
  if (a >= 0 || b < 0) return;
  const fraction = -a/(b-a);
  const x = from.x + fraction*(to.x-from.x), z = from.z + fraction*(to.z-from.z);
  if (Math.hypot(x-p.x,z-p.z) <= gateWidth) return fraction;
}

export class Progress {
  next = 0; // Gate zero starts the lap. Gate 24 completes it.
  laps = 0;
  progress = 0;
  safe = 0;
  wrong = 0;
  missed = false;
  away = 0;
  lapStart = 0;
  best = Infinity;
  finish?: number;
  dnf = false;
  position = 1;
  get finished() { return this.finish !== undefined || this.dnf; }
  get warning() { return this.missed ? 'MISSED CHECKPOINT' : this.wrong >= 1.2 ? 'WRONG WAY' : ''; }

  // Never credit a recovery displacement as a crossing.
  advance(from: Point, to: Point, dir: Direction, laps: number, time: number, deadline = Infinity) {
    const road = nearest(to.x,to.z);
    const along = dir*((to.x-from.x)*road.direction.x + (to.z-from.z)*road.direction.z) / CONFIG.step;
    const angle = this.next * interval;
    const fraction = crossing(from,to,angle*dir,dir);
    if (fraction !== undefined) {
      const at = time + fraction*CONFIG.step;
      if (at > deadline) return;
      if (this.next === gateCount) {
        this.laps++;
        this.best = Math.min(this.best, at - this.lapStart);
        this.lapStart = at;
        this.next = 0;
        if (this.laps === laps) {
          this.finish = at;
          this.progress = laps*length;
          return;
        }
      }
      this.next++;
    }
    const delta = wrap(dir*road.t - this.next*interval);
    // The polygonal road projection can lead the exact plane near a bank.
    this.missed = delta > .004;
    // A bank-side pass can leave the prior safe point a whole sector behind.
    // Rejoin on the approach, without granting the missed gate.
    if (this.missed && delta < interval) this.safe = dir*(this.next*interval - .045);
    this.away = this.missed && along > 1 ? this.away + CONFIG.step : 0;
    this.wrong = along < -2 ? this.wrong + CONFIG.step : Math.max(0,this.wrong - CONFIG.step*3);
    if (this.away >= 2 || this.wrong >= 4) return this.safe;
    // Clamp ranking to the validated segment and unwrap the start/finish seam.
    const lower = (this.next-1)*interval;
    const t = Math.max(lower, Math.min(this.next*interval, this.next*interval + delta));
    this.progress = this.laps*length + (t < 0 ? -distance(-t) : distance(t));
    if (!this.missed && delta >= -interval && along >= 0 && road.distance < CONFIG.roadWidth-1) {
      this.safe = dir * Math.min(t, this.next*interval - .003);
    }
  }
}
