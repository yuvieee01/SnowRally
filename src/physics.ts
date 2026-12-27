import { CONFIG } from './config.ts';
import { nearest, spawnAt, start, type Surface } from './track.ts';

export type Actions = { accelerate: boolean; brake: boolean; left: boolean; right: boolean; drift: boolean; boost: boolean; reset: boolean };
export type Car = {
  x: number; z: number; yaw: number; vx: number; vz: number;
  charge: number; xp: number; damage: number; drift: boolean; boosting: boolean;
  surface: Surface; safeT: number; impactCooldown: number; boostHeld: boolean;
};
export function createCar(): Car {
  return { ...start, vx: 0, vz: 0, charge: 0, xp: 0, damage: 0, drift: false, boosting: false, surface: 'snow', safeT: 0, impactCooldown: 0, boostHeld: false };
}
export function recover(car: Car) {
  Object.assign(car, spawnAt(car.safeT), { vx: 0, vz: 0, damage: 0, drift: false, boosting: false, boostHeld: false, impactCooldown: 1 });
}
export function speed(car: Car) { return Math.hypot(car.vx, car.vz); }

export function stepCar(car: Car, input: Actions, dt: number) {
  if (input.reset) { recover(car); return; }
  car.impactCooldown = Math.max(0, car.impactCooldown - dt);
  const road = nearest(car.x, car.z);
  car.surface = road.surface;
  if (road.distance < CONFIG.roadWidth - 1) car.safeT = road.t;
  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
  let forward = car.vx * fx + car.vz * fz;
  let lateral = car.vx * rx + car.vz * rz;
  const steer = Number(input.left) - Number(input.right);
  const handling = 1 - Math.min(0.35, car.damage / 250);
  const turn = Math.min(1, Math.abs(forward) / 7) * CONFIG.steering * handling;
  car.yaw += steer * turn * Math.sign(forward) * dt * (input.drift ? 1.22 : 1);
  if (input.accelerate && !input.brake) forward += CONFIG.acceleration * dt;
  if (input.brake) {
    const braking = car.surface === 'ice' ? CONFIG.brake * 0.5 : CONFIG.brake;
    if (forward > 0.5) forward = Math.max(0, forward - braking * dt);
    else forward -= CONFIG.acceleration * 0.7 * dt;
  }
  if (!input.accelerate && !input.brake) forward *= Math.exp(-CONFIG.rollingDrag * dt / 8);
  // A press commits the stored charge to one burst, even after key release.
  if (input.boost && !car.boostHeld && car.charge > 0 && forward > 3) {
    car.boosting = true;
  }
  car.boostHeld = input.boost;
  const spendingBoost = car.boosting && car.charge > 0;
  if (spendingBoost) {
    forward += CONFIG.boostAcceleration * dt;
    car.charge = Math.max(0, car.charge - 24 * dt);
    if (car.charge === 0) car.boosting = false;
  } else car.boosting = false;
  forward = Math.max(-CONFIG.reverseSpeed, Math.min(car.boosting ? CONFIG.boostSpeed : CONFIG.maxSpeed, forward));
  // Reproject velocity into the new heading so steering produces controllable slip.
  const nx = Math.sin(car.yaw), nz = Math.cos(car.yaw);
  const nrx = Math.cos(car.yaw), nrz = -Math.sin(car.yaw);
  const oldX = fx * forward + rx * lateral, oldZ = fz * forward + rz * lateral;
  forward = oldX * nx + oldZ * nz;
  lateral = oldX * nrx + oldZ * nrz;
  const grip = input.drift ? CONFIG.driftGrip : car.surface === 'ice' ? CONFIG.iceGrip : CONFIG.snowGrip;
  lateral *= Math.exp(-grip * dt);
  car.vx = nx * forward + nrx * lateral;
  car.vz = nz * forward + nrz * lateral;
  if (!input.accelerate && !input.brake && !spendingBoost && Math.hypot(car.vx, car.vz) < 0.6) {
    car.vx = 0; car.vz = 0;
  }
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  const angle = Math.atan2(Math.abs(lateral), Math.max(0.01, Math.abs(forward)));
  car.drift = input.drift && forward > 8 && angle > 0.075 && angle < 1.05;
  if (car.drift) {
    const reward = Math.min(1, angle * 3) * dt;
    car.xp += reward * 12;
    if (!spendingBoost) car.charge = Math.min(CONFIG.boostCapacity, car.charge + reward * 15);
  }
  const after = nearest(car.x, car.z);
  if (after.distance > CONFIG.boundary) {
    const dx = car.x - after.x, dz = car.z - after.z;
    const length = Math.hypot(dx, dz) || 1;
    car.x = after.x + dx / length * (CONFIG.boundary - 0.3);
    car.z = after.z + dz / length * (CONFIG.boundary - 0.3);
    car.vx *= 0.55; car.vz *= 0.55;
    if (car.impactCooldown <= 0) {
      car.damage += CONFIG.impactDamage;
      car.impactCooldown = CONFIG.recoveryDelay;
    }
    if (car.damage >= CONFIG.damageLimit) recover(car);
  }
}
