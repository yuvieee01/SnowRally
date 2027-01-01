import { CONFIG } from './config.ts';
import type { Driver } from './driver.ts';
import { recover, type Car, type RaceModifiers } from './physics.ts';
import { nearest, surfaceAt } from './track.ts';

// Distances in metres, speeds in m/s and durations in seconds.
export const interactionDefaults = {
  collisions: true, damage: true, resetCost: .25, ghostSeconds: 2,
};
const halfWidth = 1.1, halfLength = 2.24;
const diameter = 2 * Math.hypot(halfWidth, halfLength);
const ticks = (seconds: number) => Math.ceil(seconds / CONFIG.step);

// Separating axes of both chassis. At 120 Hz even opposing boosted cars
// close only 0.8 m per tick, well inside the narrowest hull dimension.
export function contact(a: Car, b: Car, margin = 0) {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (dx*dx + dz*dz > (diameter + 2 * margin) ** 2) return;
  const ax = Math.sin(a.yaw), az = Math.cos(a.yaw);
  const bx = Math.sin(b.yaw), bz = Math.cos(b.yaw);
  let depth = Infinity, nx = 0, nz = 0;
  for (const [x,z] of [[ax,az],[az,-ax],[bx,bz],[bz,-bx]]) {
    const distance = x*dx + z*dz;
    const overlap = halfLength * (Math.abs(x*ax + z*az) + Math.abs(x*bx + z*bz))
      + halfWidth * (Math.abs(x*az - z*ax) + Math.abs(x*bz - z*bx)) + margin - Math.abs(distance);
    if (overlap <= 0) return;
    if (overlap < depth) {
      const sign = Math.sign(distance || x*(a.vx-b.vx) + z*(a.vz-b.vz)) || 1;
      depth = overlap; nx = sign*x; nz = sign*z;
    }
  }
  return { depth, nx, nz };
}

function room(car: Car, dx: number, dz: number, amount: number) {
  const road = nearest(car.x + dx*amount, car.z + dz*amount);
  return road.distance <= CONFIG.boundary ? amount : 0;
}

function resolve(a: Car, b: Car, { depth, nx, nz }: NonNullable<ReturnType<typeof contact>>) {
  // Give the free car the remainder when its opponent is pinned against a bank.
  const gap = depth + .0001;
  let left = room(a, -nx, -nz, gap/2);
  const right = room(b, nx, nz, gap-left);
  if (!right) left = room(a, -nx, -nz, gap);
  a.x -= nx*left; a.z -= nz*left;
  b.x += nx*right; b.z += nz*right;

  const closing = (a.vx-b.vx)*nx + (a.vz-b.vz)*nz;
  if (closing <= 0) return 0;
  // Equal masses. Cancel closing speed during a push, with a small rebound on hits.
  const impulse = closing * (closing < 2 ? .5 : .56);
  a.vx -= nx*impulse; a.vz -= nz*impulse;
  b.vx += nx*impulse; b.vz += nz*impulse;
  if (closing > 1) {
    const lever = ((b.z-a.z)*nx - (b.x-a.x)*nz) / 2;
    const kick = Math.max(-.65, Math.min(.65, -lever*impulse*.09));
    a.yawRate += kick; b.yawRate += kick;
  }
  return closing;
}

export class Interaction {
  readonly rules: typeof interactionDefaults;
  ghost = [0, 0];
  recovered = [false, false];
  private touching = false;
  private pushing = false;
  private lockout = 0;
  constructor(options: Partial<typeof interactionDefaults> = {}) {
    this.rules = { ...interactionDefaults, ...options };
  }

  reverse = false;
  recoverDriver(driver: Driver, other: Car | undefined, index: number, t: number) {
    driver.car.safeT = t;
    recover(driver.car);
    this.protect(driver, other, index, false);
  }
  private protect(driver: Driver, other: Car | undefined, index: number, manual: boolean) {
    const car = driver.car;
    if (this.reverse) car.yaw += Math.PI;
    if (manual) car.charge *= 1 - this.rules.resetCost;
    // Only move laterally from the last safe projection, never along the route.
    const lane = index === 0 ? 1.72 : -1.72;
    const {x,z} = car;
    for (const offset of [lane, -lane, lane*2, -lane*2]) {
      car.x = x + offset*Math.cos(car.yaw);
      car.z = z - offset*Math.sin(car.yaw);
      if (!other || !contact(car, other, .2)) break;
    }
    car.surface = surfaceAt(car.safeT);
    driver.resetFeedback();
    this.ghost[index] = ticks(this.rules.ghostSeconds);
    this.recovered[index] = true;
  }

  // Called exactly once to advance both drivers on the same clock.
  step(first: Driver, second: Driver, racers?: RaceModifiers[]) {
    const drivers = [first, second], a = first.car, b = second.car;
    const classified = racers?.some(r => r.finished);
    if (this.lockout) this.lockout--;
    for (const [i, driver] of drivers.entries()) {
      this.recovered[i] = false;
      if (racers?.[i].finished) continue;
      // Normal bank contact is handled by stepCar. Recover an escaped car
      // before projection could pin it to an unrelated part of the circuit.
      if (nearest(driver.car.x, driver.car.z).distance > CONFIG.boundary + 1) {
        recover(driver.car);
        this.protect(driver, classified ? undefined : drivers[1-i].car, i, false);
        continue;
      }
      const reset = driver.tick({ damage: this.rules.damage, pushing: !classified && this.pushing, race: racers?.[i] });
      if (reset === "manual") racers?.[i].metrics?.recover(true);
      if (reset) this.protect(driver, classified ? undefined : drivers[1-i].car, i, reset === 'manual');
    }
    for (const [i] of drivers.entries()) {
      if (this.recovered[i]) continue;
      if (this.ghost[i] > 1) this.ghost[i]--;
      else if (this.ghost[i] && (classified || !contact(a,b,.2))) this.ghost[i] = 0;
    }
    this.pushing = false;
    if (!this.rules.collisions || classified || this.ghost.some(Boolean)) {
      this.touching = false;
      return 0;
    }
    const hit = contact(a,b);
    if (!hit) {
      if (!contact(a,b,.12)) this.touching = false;
      return 0;
    }
    this.pushing = true;
    const closing = resolve(a,b,hit);
    if (this.touching || this.lockout || closing < .65) return 0;
    this.touching = true;
    this.lockout = ticks(.35);

    const severity = Math.min(1, closing / 30);
    if (!this.rules.damage) return severity;
    for (const [i, driver] of drivers.entries()) {
      const metrics = racers?.[i].metrics;
      if (metrics) metrics.damage += severity * 32;
      driver.car.damage += severity * 32;
      if (driver.car.damage >= CONFIG.damageLimit) {
        recover(driver.car);
        this.protect(driver, drivers[1-i].car, i, false);
      }
    }
    return severity;
  }
}
