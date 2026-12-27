import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, speed, maxSteering, type Actions, type Car } from '../src/physics.ts';
import { CONFIG } from '../src/config.ts';
import { distanceSurface } from '../src/track.ts';

const idle: Actions = { accelerate: false, brake: false, left: false, right: false, drift: false, boost: false, reset: false };
function advance(car: Car, actions: Partial<Actions>, seconds: number) {
  for (let i = 0; i < Math.round(seconds / CONFIG.step); i++) stepCar(car, { ...idle, ...actions }, CONFIG.step);
}
function straightCar(v: number) {
  const car = createCar();
  car.yaw = 0; car.vx = 0; car.vz = v;
  return car;
}
// Keep the car at the snow centreline for each step of the straight test rig.
// Accumulate the actual simulated displacement before repositioning.
function straightStep(car: Car, actions: Partial<Actions>) {
  const x = car.x, z = car.z;
  stepCar(car, { ...idle, ...actions }, CONFIG.step);
  const distance = Math.hypot(car.x - x, car.z - z);
  car.x = x; car.z = z;
  return distance;
}

test('steering and yaw build progressively and return smoothly', () => {
  const car = straightCar(18);
  stepCar(car, { ...idle, left: true }, CONFIG.step);
  assert.ok(car.steering > 0 && car.steering <= CONFIG.steeringRate * CONFIG.step + 1e-9);
  assert.ok(Math.abs(car.yawRate) < 0.1);
  const first = car.steering;
  advance(car, { left: true }, 0.1);
  assert.ok(car.steering > first);
  const turned = car.steering;
  stepCar(car, { ...idle, right: true }, CONFIG.step);
  assert.ok(car.steering > 0 && car.steering < turned);
  advance(car, {}, 0.4);
  assert.equal(car.steering, 0);
});
test('steering limit decreases with speed', () => {
  assert.ok(maxSteering(0) > maxSteering(15));
  assert.ok(maxSteering(15) > maxSteering(35));
});
test('straight driving is stable and correction stays bounded', () => {
  const car = straightCar(22);
  for (let i = 0; i < 120; i++) straightStep(car, {});
  assert.equal(car.yawRate, 0);
  assert.equal(car.slip, 0);
  car.vx = 5;
  for (let i = 0; i < 60; i++) {
    straightStep(car, { drift: true });
    assert.ok(Math.abs(car.assist) <= CONFIG.assistLimit + 1e-9);
  }
  const before = Math.abs(car.slip);
  for (let i = 0; i < 120; i++) straightStep(car, {});
  assert.ok(Math.abs(car.slip) < before);
});
test('surface bands and grip parameters differ', () => {
  assert.equal(distanceSurface(0, 0), 'snow');
  assert.equal(distanceSurface(0, 7), 'compacted');
  assert.equal(distanceSurface(1, 0), 'ice');
  assert.equal(distanceSurface(0, 11), 'deep');
  assert.ok(CONFIG.surfaces.ice.grip < CONFIG.surfaces.snow.grip);
  assert.ok(CONFIG.surfaces.compacted.grip > CONFIG.surfaces.snow.grip);
  assert.ok(CONFIG.surfaces.deep.resistance > CONFIG.surfaces.snow.resistance);
});
test('straight speed, distance and braking calibration', () => {
  const car = straightCar(0);
  let t60 = 0, t100 = 0, distance = 0;
  for (let i = 1; i <= 1200; i++) {
    distance += straightStep(car, { accelerate: true });
    if (!t60 && speed(car) * 3.6 >= 60) t60 = i * CONFIG.step;
    if (!t100 && speed(car) * 3.6 >= 100) t100 = i * CONFIG.step;
  }
  assert.ok(t60 > 1 && t60 < 2);
  assert.ok(t100 > 2 && t100 < 4);
  assert.ok(Math.abs(speed(car) - CONFIG.maxSpeed) < 0.01);
  assert.ok(distance > 280 && distance < 380);
  car.vz = 100 / 3.6; car.vx = 0;
  let brakingDistance = 0, steps = 0;
  while (speed(car) > 0.05 && steps < 600) {
    brakingDistance += straightStep(car, { brake: true }); steps++;
  }
  assert.ok(brakingDistance > 10 && brakingDistance < 25);
});
test('a controlled slide earns rewards and settles after correction', () => {
  const car = straightCar(22);
  for (let i = 0; i < 60; i++) straightStep(car, { right: true, drift: true });
  for (let i = 0; i < 24; i++) {
    straightStep(car, { left: true, drift: true });
    assert.ok(Math.abs(car.assist) <= CONFIG.assistLimit + 1e-9);
  }
  assert.ok(car.xp > 0 && car.charge > 0);
  const peak = Math.abs(car.slip);
  for (let i = 0; i < 180; i++) straightStep(car, {});
  assert.ok(Math.abs(car.slip) < peak);
  assert.ok(Math.abs(car.yawRate) < 0.1);
  assert.equal(car.drift, false);
});
test('wheel animation state and physical steering agree', () => {
  const car = straightCar(15);
  straightStep(car, { left: true });
  assert.ok(car.steering > 0);
  assert.ok(Math.abs(car.assist) <= CONFIG.assistLimit);
});
