import test from 'node:test';
import assert from 'node:assert/strict';
import { actionsForKeys } from '../src/input.ts';
import { createCar, stepCar } from '../src/physics.ts';
import { CONFIG } from '../src/config.ts';

test('each keyboard layout maps drive and steering keys', () => {
  const wasd = actionsForKeys(new Set(['KeyW', 'KeyA']), 'wasd', false);
  const arrows = actionsForKeys(new Set(['ArrowUp', 'ArrowRight']), 'arrows', false);
  assert.ok(wasd.accelerate && wasd.left && !wasd.right);
  assert.ok(arrows.accelerate && arrows.right && !arrows.left);
  assert.ok(actionsForKeys(new Set(['KeyS', 'KeyD']), 'wasd', false).brake);
  assert.ok(actionsForKeys(new Set(['ArrowDown', 'ArrowLeft']), 'arrows', false).brake);
  assert.equal(actionsForKeys(new Set(['KeyW']), 'arrows', false).accelerate, false);
});
test('solo accepts either Shift, E and both steering layouts together', () => {
  for (const shift of ['ShiftLeft', 'ShiftRight']) {
    const a = actionsForKeys(new Set([shift, 'KeyE', 'KeyW', 'ArrowLeft']), 'solo', true);
    assert.ok(a.drift && a.boost && a.reset && a.accelerate && a.left);
  }
});
test('sensitivity changes actual steering response and is bounded', () => {
  const low = createCar(), high = createCar(), capped = createCar();
  const input = actionsForKeys(new Set(['KeyA']), 'wasd', false);
  for (const car of [low, high, capped]) {
    car.vx = Math.sin(car.yaw) * 15;
    car.vz = Math.cos(car.yaw) * 15;
  }
  for (let i = 0; i < 12; i++) {
    stepCar(low, input, CONFIG.step, 0.5);
    stepCar(high, input, CONFIG.step, 2);
    stepCar(capped, input, CONFIG.step, 10);
  }
  assert.ok(high.steering > low.steering);
  assert.equal(high.steering, capped.steering);
});
