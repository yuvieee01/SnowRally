import { CONFIG } from './config.ts';
import { nearest, spawnAt, start, type Surface } from './track.ts';

export type Actions = { accelerate: boolean; brake: boolean; left: boolean; right: boolean; drift: boolean; boost: boolean; boostPressed?: boolean; reset: boolean };
export type Car = {
  x: number; z: number; yaw: number; vx: number; vz: number;
  steering: number; yawRate: number; assist: number; rearGripFactor: number;
  frontGrip: number; rearGrip: number; slip: number; lateralAcceleration: number;
  driftSide: number; driftBlend: number; counterTime: number;
  charge: number; xp: number; damage: number; drift: boolean; boosting: boolean;
  surface: Surface; safeT: number; impactCooldown: number; boostHeld: boolean;
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const moveTowards = (v: number, target: number, step: number) => v + clamp(target - v, -step, step);
export function createCar(): Car {
  return { ...start, vx: 0, vz: 0, steering: 0, yawRate: 0, assist: 0, rearGripFactor: 1,
    frontGrip: 0, rearGrip: 0, slip: 0, lateralAcceleration: 0, driftSide: 0, driftBlend: 0, counterTime: 0, charge: 0, xp: 0, damage: 0, drift: false,
    boosting: false, surface: 'snow', safeT: 0, impactCooldown: 0, boostHeld: false };
}
export function recover(car: Car) {
  Object.assign(car, spawnAt(car.safeT), { vx: 0, vz: 0, steering: 0, yawRate: 0, assist: 0,
    rearGripFactor: 1, frontGrip: 0, rearGrip: 0, slip: 0, lateralAcceleration: 0, driftSide: 0, driftBlend: 0, counterTime: 0, damage: 0, drift: false,
    boosting: false, impactCooldown: 1 });
}
export function speed(car: Car) { return Math.hypot(car.vx, car.vz); }
export function maxSteering(speedMps: number) {
  return CONFIG.steeringHigh + (CONFIG.steeringLow - CONFIG.steeringHigh) / (1 + (Math.abs(speedMps) / CONFIG.steeringFalloff) ** 2);
}

// Track which way the car is sliding: 1 for a left-hand drift, -1 for right, 0 for grip.
// slideAngle is how far the nose points inside the direction of travel, positive to the left.
function updateDriftSide(car: Car, held: boolean, command: number, forward: number, slideAngle: number) {
  const minimum = car.driftSide === 0 ? CONFIG.driftMinSpeed : CONFIG.driftSustainSpeed;
  if (forward < minimum) { car.driftSide = 0; return; }
  if (!held) {
    if (Math.abs(slideAngle) < CONFIG.driftExitAngle) car.driftSide = 0;
  } else if (car.driftSide === 0) {
    if (command !== 0) car.driftSide = command;
    else if (Math.abs(slideAngle) > 0.06) car.driftSide = Math.sign(slideAngle);
  } else if (command === -car.driftSide && slideAngle * car.driftSide <= 0) {
    car.driftSide = command;
  }
}

export type RaceModifiers = { metrics?: import("./results.ts").RaceMetrics; assist: number; launch: boolean; nitro: boolean; finished: boolean };
export type ContactRules = { damage: boolean; pushing: boolean; race?: RaceModifiers };
export function stepCar(car: Car, input: Actions, dt: number, sensitivity = 1, rules?: ContactRules) {
  if (input.reset) { recover(car); return; }
  car.impactCooldown = Math.max(0, car.impactCooldown - dt);
  const road = nearest(car.x, car.z);
  car.surface = road.surface;
  if (!rules?.race && road.distance < CONFIG.roadWidth - 1) car.safeT = road.t;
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
  updateDriftSide(car, input.drift, command, forward, -car.slip);
  const sliding = car.driftSide !== 0;
  car.counterTime = sliding && command === -car.driftSide ? car.counterTime + dt : 0;
  const driftRequest = sliding && input.drift;
  car.driftBlend += (Number(driftRequest) - car.driftBlend)
    * (1 - Math.exp(-(driftRequest ? CONFIG.driftBlendIn : CONFIG.driftBlendOut) * dt));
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
  const race = rules?.race;
  const assist = race?.assist ?? 0;
  const limitSpeed = CONFIG.maxSpeed * (1 + .03 * assist);
  if (race?.nitro === false) car.boosting = false;
  else if (input.boostPressed ?? (input.boost && !car.boostHeld)) {
    if (car.boosting) car.boosting = false;
    else if (car.charge > 0 && forward > 3) {
      car.boosting = true;
      if (race?.metrics) race.metrics.boosts++;
    }
  }
  car.boostHeld = input.boost;
  const spending = car.boosting && car.charge > 0;
  if (spending) {
    car.charge = Math.max(0, car.charge - 24 * dt);
    if (car.charge === 0) car.boosting = false;
  } else car.boosting = false;
  const oldForward = forward;
  const cornerUse = clamp(Math.abs(forward * car.yawRate) / surface.grip, 0, 0.9);
  const gripReserve = Math.sqrt(1 - cornerUse * cornerUse);
  // Spinning rear wheels keep driving the car through a slide.
  const longitudinalReserve = gripReserve + Math.max(0, CONFIG.driftDriveReserve - gripReserve) * car.driftBlend;
  if (input.brake) {
    if (forward > 0) forward = Math.max(0, forward - CONFIG.brake * surface.brake * longitudinalReserve * dt);
    else forward -= CONFIG.acceleration * 0.7 * dt;
  } else if (input.accelerate && forward <= limitSpeed + 1e-8) forward += CONFIG.acceleration * surface.drive * longitudinalReserve * dt;
  if (spending || race?.launch) forward += CONFIG.boostAcceleration * dt;
  const resistance = (CONFIG.rollingDrag * surface.resistance + CONFIG.airDrag * forward * forward) * dt;
  forward = moveTowards(forward, 0, resistance);
  forward = clamp(forward, Math.min(-CONFIG.reverseSpeed, oldForward), spending ? CONFIG.boostSpeed : Math.max(limitSpeed, oldForward));

  // Limit requested yaw by the lateral acceleration available on the surface.
  car.frontGrip = surface.grip * CONFIG.frontShare;
  car.rearGrip = surface.grip * CONFIG.rearShare * car.rearGripFactor;
  const geometricYaw = forward * Math.tan(steer) / CONFIG.wheelbase;
  const yawLimit = surface.grip * CONFIG.yawGripMargin / Math.max(3, Math.abs(forward));
  const geometricLimited = clamp(geometricYaw, -yawLimit, yawLimit);
  const steeringFraction = clamp(Math.tan(steer) / Math.tan(maxSteering(forward)), -1, 1);
  const gripLimitedYaw = yawLimit * steeringFraction * Math.sign(forward || 1);
  const gripBlend = clamp((Math.abs(forward) - 3) / 5, 0, 1);
  let targetYaw = geometricLimited * (1 - gripBlend) + gripLimitedYaw * gripBlend;
  let yawResponse: number = CONFIG.yawResponse;
  if (sliding) {
    // In a slide the driver steers the slide angle. The nose follows the turning
    // path plus whatever rotation is needed to reach that angle, so it cannot spin.
    const slideAngle = -Math.atan2(lateral, Math.max(0.01, forward));
    const pathRate = (car.lateralAcceleration * Math.cos(slideAngle) + (forward - oldForward) / dt * Math.sin(slideAngle))
      / Math.max(3, Math.hypot(forward, lateral));
    const into = command * car.driftSide;
    const wantedAngle = !input.drift ? 0 : car.driftSide * (into < 0
      ? (car.counterTime < CONFIG.driftSwapTime ? CONFIG.driftTrimAngle : -CONFIG.driftCounterAngle)
      : CONFIG.driftNeutralAngle + into * CONFIG.driftSteerAngle);
    const gain = (input.drift ? CONFIG.driftAngleGain : CONFIG.driftExitGain) * Math.sqrt(steeringScale);
    // Slides build more gradually on slippery surfaces.
    const angleRate = CONFIG.driftAngleRate * Math.sqrt(Math.min(1, surface.grip / CONFIG.surfaces.snow.grip));
    targetYaw = pathRate + clamp((wantedAngle - slideAngle) * gain, -angleRate, angleRate);
    yawResponse = CONFIG.driftYawResponse;
  }
  car.yawRate += (targetYaw - car.yawRate) * (1 - Math.exp(-yawResponse * dt));
  car.yaw += car.yawRate * dt;
  const nx = Math.sin(car.yaw), nz = Math.cos(car.yaw);
  const nrx = Math.cos(car.yaw), nrz = -Math.sin(car.yaw);
  // Rotate the body frame around unchanged world momentum.
  const worldX = fx * forward + rx * lateral;
  const worldZ = fz * forward + rz * lateral;
  forward = worldX * nx + worldZ * nz;
  lateral = worldX * nrx + worldZ * nrz;
  // A committed slide digs in and carves, so drifting tightens the line.
  const carve = Math.min(1, Math.abs(car.slip) / CONFIG.driftNeutralAngle) * car.driftBlend;
  const lateralGrip = car.frontGrip + car.rearGrip + surface.grip * CONFIG.driftCornerGrip * carve;
  const lateralForce = clamp(-lateral * CONFIG.lateralResponse, -lateralGrip, lateralGrip);
  car.lateralAcceleration = lateralForce;
  lateral += lateralForce * dt;
  car.vx = nx * forward + nrx * lateral;
  car.vz = nz * forward + nrz * lateral;
  // A sustained bumper push must overcome the parked-car cutoff.
  if (!rules?.pushing && !input.accelerate && !input.brake && !spending && Math.hypot(car.vx, car.vz) < 0.25) {
    car.vx = 0; car.vz = 0; car.yawRate = 0;
  }
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  const actualForward = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);
  const actualLateral = car.vx * Math.cos(car.yaw) - car.vz * Math.sin(car.yaw);
  car.slip = Math.atan2(actualLateral * Math.sign(actualForward || 1), Math.max(0.01, Math.abs(actualForward)));
  car.drift = input.drift && actualForward > CONFIG.driftMinSpeed && Math.abs(car.slip) > CONFIG.driftMinAngle && Math.abs(car.slip) < CONFIG.maxDriftAngle;
  race?.metrics?.sample(speed(car), car.drift);
  if (car.drift) {
    const reward = Math.min(1, Math.abs(car.slip) * 1.8) * dt;
    car.xp += reward * 12;
    if (!spending && race?.nitro !== false) car.charge = Math.min(CONFIG.boostCapacity, car.charge + reward * 15 * (1 + .15 * assist));
  }
  const after = nearest(car.x, car.z);
  if (after.distance > CONFIG.boundary - 0.5 && speed(car) > 2) {
    // Turn a nose that points into the wall back along the road.
    const nx = (car.x - after.x) / after.distance, nz = (car.z - after.z) / after.distance;
    const noseIn = Math.sin(car.yaw) * nx + Math.cos(car.yaw) * nz;
    const noseAlong = Math.cos(car.yaw) * nx - Math.sin(car.yaw) * nz;
    if (noseIn > 0 && car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw) > 0) {
      car.yaw -= Math.sign(noseAlong || 1) * Math.min(1, noseIn * 3) * CONFIG.wallDeflection * dt;
    }
  }
  if (after.distance > CONFIG.boundary) {
    const dx = car.x - after.x, dz = car.z - after.z;
    const length = Math.hypot(dx, dz) || 1;
    const nx = dx / length, nz = dz / length;
    car.x = after.x + nx * (CONFIG.boundary - 0.05);
    car.z = after.z + nz * (CONFIG.boundary - 0.05);
    // Remove only the speed going into the wall, so a glancing touch slides along it.
    const outward = car.vx * nx + car.vz * nz;
    if (outward > 0) {
      car.vx -= outward * (1 + CONFIG.wallBounce) * nx;
      car.vz -= outward * (1 + CONFIG.wallBounce) * nz;
    }
    const fresh = car.impactCooldown <= 0;
    if (fresh) {
      car.vx *= CONFIG.wallScrub; car.vz *= CONFIG.wallScrub;
      car.yawRate *= 0.6;
      if (rules?.damage !== false) {
        const damage = CONFIG.impactDamage * clamp(outward / CONFIG.wallFullImpact, 0.15, 1);
        car.damage += damage;
        if (race?.metrics) race.metrics.damage += damage;
      }
      car.impactCooldown = CONFIG.recoveryDelay;
    }
    if (car.damage >= CONFIG.damageLimit) recover(car);
    if (fresh && outward > .65) return Math.min(1, outward / CONFIG.wallFullImpact);
  }
}
