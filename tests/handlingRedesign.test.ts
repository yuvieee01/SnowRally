import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.ts';
import { createCar, stepCar, type Actions, type Car } from '../src/physics.ts';
import { spawnAt } from '../src/track.ts';
import { interpolateCar } from '../src/interpolation.ts';

const idle: Actions = { accelerate: false, brake: false, left: false, right: false, drift: false, boost: false, reset: false };
function fixture(speed: number, ice = false) {
  const car = createCar();
  Object.assign(car, spawnAt(ice ? 1 : 0));
  car.yaw = 0; car.vz = speed;
  const origin = { x: car.x, z: car.z };
  return { car, tick(input: Partial<Actions>, seconds: number) {
    // Isolate one surface for repeatable handling measurements.
    for (let i = 0; i < Math.round(seconds / CONFIG.step); i++) {
      stepCar(car, { ...idle, ...input }, CONFIG.step);
      car.x = origin.x; car.z = origin.z;
    }
  } };
}
test('gentle and tight turns are symmetric and differ in magnitude', () => {
  for (const side of ['left', 'right'] as const) {
    const gentle = fixture(16), tight = fixture(16);
    gentle.tick({ [side]: true }, 0.06);
    gentle.tick({}, 0.08);
    tight.tick({ [side]: true }, 0.35);
    assert.equal(Math.sign(gentle.car.yawRate), side === 'left' ? 1 : -1);
    assert.ok(Math.abs(tight.car.yawRate) > Math.abs(gentle.car.yawRate));
    assert.ok(Math.abs(tight.car.yawRate) < 1);
    assert.equal(tight.car.drift, false);
  }
});
test('high speed cornering respects surface grip and ice has less authority', () => {
  const snow = fixture(34), ice = fixture(34, true);
  snow.tick({ right: true }, 0.4); ice.tick({ right: true }, 0.4);
  assert.ok(Math.abs(ice.car.yawRate) < Math.abs(snow.car.yawRate));
  assert.ok(ice.car.frontGrip < snow.car.frontGrip);
  assert.ok(Math.abs(snow.car.yawRate) <= CONFIG.surfaces.snow.grip / 30);
});
test('drift initiation, hold, countersteer and release use progressive grip', () => {
  const normal = fixture(24), drift = fixture(24);
  normal.tick({ right: true }, 1);
  drift.tick({ right: true, drift: true }, 1);
  assert.ok(drift.car.rearGrip < normal.car.rearGrip);
  assert.ok(Math.abs(drift.car.slip) > Math.abs(normal.car.slip));
  assert.ok(drift.car.xp > 0);
  const yawBefore = drift.car.yawRate;
  drift.tick({ left: true, drift: true }, 0.3);
  assert.ok(drift.car.yawRate > yawBefore);
  const slipBefore = Math.abs(drift.car.slip);
  drift.tick({}, 1.5);
  assert.ok(Math.abs(drift.car.slip) < slipBefore);
  assert.ok(drift.car.rearGripFactor > 0.99);
  assert.equal(drift.car.drift, false);
});
test('crossing surfaces changes grip without a velocity reset', () => {
  const car = createCar();
  Object.assign(car, spawnAt(0));
  car.vx = Math.sin(car.yaw) * 15; car.vz = Math.cos(car.yaw) * 15;
  stepCar(car, idle, CONFIG.step);
  assert.equal(car.surface, 'snow');
  Object.assign(car, spawnAt(1));
  stepCar(car, idle, CONFIG.step);
  assert.equal(car.surface, 'ice');
  assert.equal(car.frontGrip, CONFIG.surfaces.ice.grip * CONFIG.frontShare);
});
test('render interpolation takes the short path across the yaw boundary', () => {
  const a = createCar(), b: Car = { ...a, x: a.x + 2, yaw: -Math.PI + 0.1 };
  a.yaw = Math.PI - 0.1;
  const middle = interpolateCar(a, b, 0.5);
  assert.ok(Math.abs(Math.abs(middle.yaw) - Math.PI) < 1e-8);
  assert.equal(middle.x, a.x + 1);
});
test('fixed ticks produce the same state at 60 and 144 render Hz', () => {
  function run(hz: number) {
    const car = createCar();
    let accumulator = 0, ticks = 0;
    for (let frame = 0; frame < hz * 2; frame++) {
      accumulator += 1 / hz;
      while (accumulator + 1e-10 >= CONFIG.step) {
        stepCar(car, { ...idle, accelerate: true, left: ticks > 100 && ticks < 150 }, CONFIG.step);
        accumulator -= CONFIG.step; ticks++;
      }
    }
    return { car, ticks };
  }
  assert.deepEqual(run(60), run(144));
});
