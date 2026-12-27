import { CONFIG } from './config.ts';
import { nearest, spawnAt, start, type Surface } from './track.ts';

export type Actions = { accelerate: boolean; brake: boolean; left: boolean; right: boolean; drift: boolean; boost: boolean; reset: boolean };
export type Car = {
  x: number; z: number; yaw: number; vx: number; vz: number;
  steering: number; yawRate: number; assist: number; rearGripFactor: number;
  frontGrip: number; rearGrip: number; slip: number;
  charge: number; xp: number; damage: number; drift: boolean; boosting: boolean;
  surface: Surface; safeT: number; impactCooldown: number; boostHeld: boolean;
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const moveTowards = (v: number, target: number, step: number) => v + clamp(target - v, -step, step);
export function createCar(): Car {
  return { ...start, vx: 0, vz: 0, steering: 0, yawRate: 0, assist: 0, rearGripFactor: 1,
    frontGrip: 0, rearGrip: 0, slip: 0, charge: 0, xp: 0, damage: 0, drift: false,
    boosting: false, surface: 'snow', safeT: 0, impactCooldown: 0, boostHeld: false };
}
export function recover(car: Car) {
  Object.assign(car, spawnAt(car.safeT), { vx: 0, vz: 0, steering: 0, yawRate: 0, assist: 0,
    rearGripFactor: 1, frontGrip: 0, rearGrip: 0, slip: 0, damage: 0, drift: false,
    boosting: false, boostHeld: false, impactCooldown: 1 });
}
export function speed(car: Car) { return Math.hypot(car.vx, car.vz); }
export function maxSteering(speedMps: number) {
  return CONFIG.steeringHigh + (CONFIG.steeringLow - CONFIG.steeringHigh) / (1 + (Math.abs(speedMps) / CONFIG.steeringFalloff) ** 2);
}

export function stepCar(car: Car, input: Actions, dt: number, sensitivity = 1) {
  if (input.reset) { recover(car); return; }
  car.impactCooldown = Math.max(0, car.impactCooldown - dt);
  const road = nearest(car.x, car.z);
  car.surface = road.surface;
  if (road.distance < CONFIG.roadWidth - 1) car.safeT = road.t;
  const surface = CONFIG.surfaces[car.surface];
  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
  let forward = car.vx * fx + car.vz * fz;
  let lateral = car.vx * rx + car.vz * rz;
  const command = Number(input.left) - Number(input.right);
  const steeringScale = clamp(sensitivity, 0.5, 2);
  const limit = Math.min(0.85, maxSteering(forward) * steeringScale) * (1 - Math.min(0.35, car.damage / 250));
  const target = command * limit;
  const rate = command === 0 ? CONFIG.steeringReturnRate : CONFIG.steeringRate;
  car.steering = moveTowards(car.steering, target, rate * Math.sqrt(steeringScale) * dt);
  const driftRequest = input.drift && Math.abs(forward) > 8 && (command !== 0 || Math.abs(car.slip) > 0.06);
  car.rearGripFactor += ((driftRequest ? CONFIG.driftRearGrip : 1) - car.rearGripFactor) * (1 - Math.exp(-CONFIG.driftGripRate * dt));
  // A small additive correction only after measurable sideslip develops.
  const slipBefore = Math.atan2(lateral * Math.sign(forward || 1), Math.max(3, Math.abs(forward)));
  const assistTarget = Math.abs(forward) > 8 ? clamp((slipBefore * CONFIG.assistStrength - car.yawRate * 0.012)
    * clamp((Math.abs(slipBefore) - 0.08) / 0.25, 0, 1), -CONFIG.assistLimit, CONFIG.assistLimit) : 0;
  car.assist = moveTowards(car.assist, assistTarget, 0.18 * dt);
  const steer = car.steering + car.assist;
  if (input.boost && !car.boostHeld && car.charge > 0 && forward > 3) car.boosting = true;
  car.boostHeld = input.boost;
  const spending = car.boosting && car.charge > 0;
  if (spending) {
    car.charge = Math.max(0, car.charge - 24 * dt);
    if (car.charge === 0) car.boosting = false;
  } else car.boosting = false;
  const oldForward = forward;
  if (input.brake) {
    if (forward > 0) forward = Math.max(0, forward - CONFIG.brake * surface.brake * dt);
    else forward -= CONFIG.acceleration * 0.7 * dt;
  } else if (input.accelerate && forward <= CONFIG.maxSpeed + 1e-8) forward += CONFIG.acceleration * dt;
  if (spending) forward += CONFIG.boostAcceleration * dt;
  const resistance = (CONFIG.rollingDrag * surface.resistance + CONFIG.airDrag * forward * forward) * dt;
  forward = moveTowards(forward, 0, resistance);
  forward = clamp(forward, -CONFIG.reverseSpeed, spending ? CONFIG.boostSpeed : Math.max(CONFIG.maxSpeed, oldForward));

  const absV = Math.abs(forward);
  const direction = Math.sign(forward || 1);
  const denom = Math.max(3, absV);
  const frontSlip = steer * direction - Math.atan2(lateral + CONFIG.frontAxle * car.yawRate, denom);
  const rearSlip = -Math.atan2(lateral - CONFIG.rearAxle * car.yawRate, denom);
  car.frontGrip = surface.grip * 0.53;
  car.rearGrip = surface.grip * 0.47 * car.rearGripFactor;
  const frontForce = clamp(CONFIG.frontStiffness * frontSlip, -car.frontGrip, car.frontGrip);
  const rearForce = clamp(CONFIG.rearStiffness * rearSlip, -car.rearGrip, car.rearGrip);
  const recovery = !input.drift && command === 0
    ? clamp((Math.abs(slipBefore) - 0.06) / 0.3, 0, 1) : 0;
  const damping = CONFIG.yawDamping + CONFIG.recoveryYawDamping * recovery;
  const dynamicYaw = (CONFIG.frontAxle * frontForce - CONFIG.rearAxle * rearForce) / CONFIG.yawInertiaPerMass
    - car.yawRate * damping;
  const blend = clamp((absV - 3) / 5, 0, 1);
  const kinematicYaw = forward * Math.tan(steer) / CONFIG.wheelbase;
  car.yawRate += (dynamicYaw * blend + (kinematicYaw - car.yawRate) * 9 * (1 - blend)) * dt;
  // Integrate tyre forces in the old body frame, then retain world momentum.
  // The next step projects this velocity onto the newly rotated body axes.
  forward -= frontForce * Math.sin(steer) * blend * dt;
  lateral += ((frontForce * Math.cos(steer) + rearForce) * blend
    + (car.yawRate * forward - lateral * 9) * (1 - blend)) * dt;
  car.vx = fx * forward + rx * lateral;
  car.vz = fz * forward + rz * lateral;
  car.yaw += car.yawRate * dt;
  if (!input.accelerate && !input.brake && !spending && Math.hypot(car.vx, car.vz) < 0.25) {
    car.vx = 0; car.vz = 0; car.yawRate = 0;
  }
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  const actualForward = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);
  const actualLateral = car.vx * Math.cos(car.yaw) - car.vz * Math.sin(car.yaw);
  car.slip = Math.atan2(actualLateral * Math.sign(actualForward || 1), Math.max(0.01, Math.abs(actualForward)));
  car.drift = input.drift && actualForward > 8 && Math.abs(car.slip) > 0.055 && Math.abs(car.slip) < 0.65;
  if (car.drift) {
    const reward = Math.min(1, Math.abs(car.slip) * 3) * dt;
    car.xp += reward * 12;
    if (!spending) car.charge = Math.min(CONFIG.boostCapacity, car.charge + reward * 15);
  }
  const after = nearest(car.x, car.z);
  if (after.distance > CONFIG.boundary) {
    const dx = car.x - after.x, dz = car.z - after.z;
    const length = Math.hypot(dx, dz) || 1;
    car.x = after.x + dx / length * (CONFIG.boundary - 0.3);
    car.z = after.z + dz / length * (CONFIG.boundary - 0.3);
    car.vx *= 0.55; car.vz *= 0.55;
    car.yawRate *= 0.6;
    if (car.impactCooldown <= 0) {
      car.damage += CONFIG.impactDamage;
      car.impactCooldown = CONFIG.recoveryDelay;
    }
    if (car.damage >= CONFIG.damageLimit) recover(car);
  }
}
