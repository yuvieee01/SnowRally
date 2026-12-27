import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, speed, recover, type Actions } from '../src/physics.ts';
import { CONFIG } from '../src/config.ts';
import { center, nearest, spawnAt, surfaceAt } from '../src/track.ts';

const idle: Actions = { accelerate: false, brake: false, left: false, right: false, drift: false, boost: false, reset: false };
function simulate(car: ReturnType<typeof createCar>, input: Partial<Actions>, seconds: number) {
  for (let i = 0; i < Math.round(seconds / CONFIG.step); i++) stepCar(car, { ...idle, ...input }, CONFIG.step);
}
test('track and surface queries agree', () => {
  const p = center(1);
  assert.ok(nearest(p.x, p.z).distance < 0.01);
  assert.equal(surfaceAt(1), 'ice');
  assert.equal(surfaceAt(0), 'snow');
});
test('accelerate, brake and reverse', () => {
  const car = createCar();
  simulate(car, { accelerate: true }, 1);
  const before = speed(car);
  assert.ok(before > 8);
  simulate(car, { brake: true }, 0.3);
  assert.ok(speed(car) < before);
  simulate(car, { brake: true }, 1);
  assert.ok(car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw) < 0);
});
test('drifting earns boost and boost spends charge', () => {
  const car = createCar();
  simulate(car, { accelerate: true }, 1.5);
  simulate(car, { accelerate: true, right: true, drift: true }, 0.5);
  assert.ok(car.xp > 0 && car.charge > 0);
  const charge = car.charge;
  simulate(car, { boost: true }, 0.1);
  assert.ok(car.charge < charge);
});
test('ice preserves more lateral velocity than snow', () => {
  const snow = createCar(), ice = createCar();
  Object.assign(ice, spawnAt(1));
  for (const car of [snow, ice]) {
    car.vx = Math.sin(car.yaw) * 12 + Math.cos(car.yaw) * 4;
    car.vz = Math.cos(car.yaw) * 12 - Math.sin(car.yaw) * 4;
    stepCar(car, idle, CONFIG.step);
  }
  const lateral = (car: typeof snow) => Math.abs(car.vx * Math.cos(car.yaw) - car.vz * Math.sin(car.yaw));
  assert.ok(lateral(ice) > lateral(snow));
});
test('collision damages and recovery stays nearby', () => {
  const car = createCar();
  car.x += CONFIG.boundary + 2;
  stepCar(car, idle, CONFIG.step);
  assert.ok(car.damage > 0);
  car.safeT = 2;
  recover(car);
  assert.ok(nearest(car.x, car.z).distance < 0.01);
  assert.equal(car.damage, 0);
  assert.equal(speed(car), 0);
});
test('left and right steer toward the corresponding screen sides', () => {
  const left = createCar(), right = createCar();
  simulate(left, { accelerate: true }, 1);
  simulate(right, { accelerate: true }, 1);
  const initialYaw = left.yaw;
  simulate(left, { accelerate: true, left: true }, 0.1);
  simulate(right, { accelerate: true, right: true }, 0.1);
  assert.ok(left.yaw > initialYaw);
  assert.ok(right.yaw < initialYaw);
});
test('ordinary steering does not display drift or earn XP and boost', () => {
  const car = createCar();
  simulate(car, { accelerate: true }, 1.5);
  simulate(car, { accelerate: true, right: true }, 0.5);
  assert.equal(car.drift, false);
  assert.equal(car.xp, 0);
  assert.equal(car.charge, 0);
});
test('holding drift without sufficient speed does not earn rewards', () => {
  const car = createCar();
  simulate(car, { drift: true, right: true }, 1);
  assert.equal(car.drift, false);
  assert.equal(car.xp, 0);
});
test('one boost press spends the entire reserve after release', () => {
  const car = createCar();
  simulate(car, { accelerate: true }, 1);
  car.charge = 30;
  simulate(car, { accelerate: true, boost: true }, 0.1);
  assert.ok(car.boosting && car.charge < 30 && car.charge > 0);
  simulate(car, { accelerate: true }, 1.3);
  assert.equal(car.charge, 0);
  assert.equal(car.boosting, false);
});
test('holding boost does not trigger a second burst', () => {
  const car = createCar();
  simulate(car, { accelerate: true }, 1);
  car.charge = 2;
  simulate(car, { accelerate: true, boost: true }, 0.2);
  car.charge = 10;
  simulate(car, { accelerate: true, boost: true }, 0.1);
  assert.equal(car.charge, 10);
  assert.equal(car.boosting, false);
});
