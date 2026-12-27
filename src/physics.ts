import { CONFIG } from './config.ts';
import { nearest, spawnAt, start, type Surface } from './track.ts';

export type Actions = { accelerate: boolean; brake: boolean; left: boolean; right: boolean; drift: boolean; boost: boolean; reset: boolean };
export type Car = {
  x: number; z: number; yaw: number; vx: number; vz: number;
  steering: number; yawRate: number; assist: number; rearGripFactor: number;
  frontGrip: number; rearGrip: number; slip: number; lateralAcceleration: number;
  charge: number; xp: number; damage: number; drift: boolean; boosting: boolean;
  surface: Surface; safeT: number; impactCooldown: number; boostHeld: boolean;
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const moveTowards = (v: number, target: number, step: number) => v + clamp(target - v, -step, step);
export function createCar(): Car {
  return { ...start, vx: 0, vz: 0, steering: 0, yawRate: 0, assist: 0, rearGripFactor: 1,
    frontGrip: 0, rearGrip: 0, slip: 0, lateralAcceleration: 0, charge: 0, xp: 0, damage: 0, drift: false,
    boosting: false, surface: 'snow', safeT: 0, impactCooldown: 0, boostHeld: false };
}
export function recover(car: Car) {
  Object.assign(car, spawnAt(car.safeT), { vx: 0, vz: 0, steering: 0, yawRate: 0, assist: 0,
    rearGripFactor: 1, frontGrip: 0, rearGrip: 0, slip: 0, lateralAcceleration: 0, damage: 0, drift: false,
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
  const gripRate = driftRequest ? CONFIG.driftGripRate : CONFIG.gripRecoveryRate;
  car.rearGripFactor += ((driftRequest ? CONFIG.driftRearGrip : 1) - car.rearGripFactor) * (1 - Math.exp(-gripRate * dt));
  const slipBefore = Math.atan2(lateral * Math.sign(forward || 1), Math.max(3, Math.abs(forward)));
  // Assistance aligns the nose toward travel only when it agrees with the driver.
  const agreement = command === 0 ? 1 : Math.sign(command) === Math.sign(slipBefore) ? 0.25 : 0;
  const assistTarget = Math.abs(forward) > CONFIG.driftMinSpeed
    ? clamp((slipBefore * CONFIG.assistStrength - car.yawRate * CONFIG.assistYawDamping)
      * clamp((Math.abs(slipBefore) - CONFIG.assistStartAngle) / CONFIG.assistRampAngle, 0, 1)
      * agreement * Math.min(1, surface.grip / CONFIG.surfaces.snow.grip), -CONFIG.assistLimit, CONFIG.assistLimit)
    : 0;
  car.assist = moveTowards(car.assist, assistTarget, CONFIG.assistLimit * CONFIG.yawResponse * dt);
  const steer = car.steering + car.assist;
  if (input.boost && !car.boostHeld && car.charge > 0 && forward > 3) car.boosting = true;
  car.boostHeld = input.boost;
  const spending = car.boosting && car.charge > 0;
  if (spending) {
    car.charge = Math.max(0, car.charge - 24 * dt);
    if (car.charge === 0) car.boosting = false;
  } else car.boosting = false;
  const oldForward = forward;
  const cornerUse = clamp(Math.abs(forward * car.yawRate) / surface.grip, 0, 0.9);
  const longitudinalReserve = Math.sqrt(1 - cornerUse * cornerUse);
  if (input.brake) {
    if (forward > 0) forward = Math.max(0, forward - CONFIG.brake * surface.brake * longitudinalReserve * dt);
    else forward -= CONFIG.acceleration * 0.7 * dt;
  } else if (input.accelerate && forward <= CONFIG.maxSpeed + 1e-8) forward += CONFIG.acceleration * surface.drive * longitudinalReserve * dt;
  if (spending) forward += CONFIG.boostAcceleration * dt;
  const resistance = (CONFIG.rollingDrag * surface.resistance + CONFIG.airDrag * forward * forward) * dt;
  forward = moveTowards(forward, 0, resistance);
  forward = clamp(forward, -CONFIG.reverseSpeed, spending ? CONFIG.boostSpeed : Math.max(CONFIG.maxSpeed, oldForward));

  // Limit requested yaw by the lateral acceleration available on the surface.
  // Shift reduces rear grip, leaving momentum to produce the slide naturally.
  car.frontGrip = surface.grip * CONFIG.frontShare;
  car.rearGrip = surface.grip * CONFIG.rearShare * car.rearGripFactor;
  const geometricYaw = forward * Math.tan(steer) / CONFIG.wheelbase;
  const yawLimit = surface.grip * CONFIG.yawGripMargin / Math.max(3, Math.abs(forward));
  const geometricLimited = clamp(geometricYaw, -yawLimit, yawLimit);
  const steeringFraction = clamp(Math.tan(steer) / Math.tan(maxSteering(forward)), -1, 1);
  const gripLimitedYaw = yawLimit * steeringFraction * Math.sign(forward || 1);
  const gripBlend = clamp((Math.abs(forward) - 3) / 5, 0, 1);
  const targetYaw = geometricLimited * (1 - gripBlend) + gripLimitedYaw * gripBlend;
  car.yawRate += (targetYaw - car.yawRate) * (1 - Math.exp(-CONFIG.yawResponse * dt));
  car.yaw += car.yawRate * dt;
  const nx = Math.sin(car.yaw), nz = Math.cos(car.yaw);
  const nrx = Math.cos(car.yaw), nrz = -Math.sin(car.yaw);
  // Rotate the body frame around unchanged world momentum.
  const worldX = fx * forward + rx * lateral;
  const worldZ = fz * forward + rz * lateral;
  forward = worldX * nx + worldZ * nz;
  lateral = worldX * nrx + worldZ * nrz;
  const lateralForce = clamp(-lateral * CONFIG.lateralResponse,
    -(car.frontGrip + car.rearGrip), car.frontGrip + car.rearGrip);
  car.lateralAcceleration = lateralForce;
  lateral += lateralForce * dt;
  car.vx = nx * forward + nrx * lateral;
  car.vz = nz * forward + nrz * lateral;
  if (!input.accelerate && !input.brake && !spending && Math.hypot(car.vx, car.vz) < 0.25) {
    car.vx = 0; car.vz = 0; car.yawRate = 0;
  }
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  const actualForward = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);
  const actualLateral = car.vx * Math.cos(car.yaw) - car.vz * Math.sin(car.yaw);
  car.slip = Math.atan2(actualLateral * Math.sign(actualForward || 1), Math.max(0.01, Math.abs(actualForward)));
  car.drift = input.drift && actualForward > CONFIG.driftMinSpeed && Math.abs(car.slip) > CONFIG.driftMinAngle && Math.abs(car.slip) < CONFIG.maxDriftAngle;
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
