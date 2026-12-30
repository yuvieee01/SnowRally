import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.ts';
import { Keyboard, actionsForKeys } from '../src/input.ts';
import { createCar, stepCar } from '../src/physics.ts';
import { gearbox, Transmission } from '../src/transmission.ts';
import { levels } from '../src/audio.ts';

const dt = CONFIG.step;
const idle = actionsForKeys(new Set(), 'wasd', false);

function rig() {
  const events = new EventTarget();
  Object.assign(globalThis, { window: events });
  const keys = new Keyboard();
  keys.setEnabled(true);
  const car = createCar();
  const down = (code: string, repeat = false) => events.dispatchEvent(Object.assign(
    new Event('keydown'), { code, repeat, shiftKey: code.startsWith('Shift') }));
  const up = (code: string) => events.dispatchEvent(Object.assign(new Event('keyup'), { code }));
  const tap = (code: string) => { down(code); up(code); };
  function run(n = 1) {
    for (let i = 0; i < n; i++) stepCar(car, keys.read(car, dt), dt);
  }
  return { keys, car, down, up, tap, run, events };
}

test('distinct Shift edges arm and cancel, stationary input never earns XP', () => {
  const { keys, down, up, run, car, tap } = rig();
  down('ShiftLeft'); down('ShiftLeft', true); down('ShiftLeft'); run();
  up('ShiftLeft'); run(120);
  assert.equal(keys.drift.phase, 'armed');
  assert.equal(car.xp, 0);
  tap('ShiftRight'); run();
  assert.equal(keys.drift.phase, 'off');
});

for (const [into, opposite] of [['KeyD','KeyA'], ['KeyA','KeyD']]) {
  test('real slide, brief centring, correction, settled exit and rearm '+into, () => {
    const { keys, down, up, run, car, tap } = rig();
    car.vz = 16;
    tap('ShiftRight'); down(into); run(55);
    assert.ok(car.drift && car.xp > 0 && car.charge > 0);
    up(into); run(8);
    assert.equal(keys.drift.phase, 'drifting');
    down(opposite); run(25); up(opposite); run(12);
    assert.equal(keys.drift.phase, 'recovering');
    for (let i=0; i<180 && keys.drift.enabled; i++) run();
    assert.equal(car.damage, 0);
    assert.equal(keys.drift.phase, 'off');
    assert.ok(!car.drift && Math.abs(car.slip) < .075);
    tap('ShiftLeft'); down(into); run(42);
    assert.ok(car.drift);
    tap('KeyR'); run();
    assert.ok(!keys.drift.enabled && !car.drift && !car.boosting);
  });
}
test('linked turn interrupts recovery and stopping clears the latch', () => {
  const { keys, down, up, run, car, tap } = rig();
  car.vz = 17;
  tap('ShiftLeft'); down('KeyD'); run(50); up('KeyD');
  down('KeyA'); run(20); up('KeyA'); run(8);
  down('KeyA'); run(110);
  assert.ok(keys.drift.enabled && car.driftSide === 1);
  car.vx = car.vz = 0; run();
  assert.equal(keys.drift.phase, 'off');
});
test('boost release, cancellation, exact retained reserve and reuse on adjacent ticks', () => {
  const { car, down, up, tap, run } = rig();
  car.vz = 12; car.charge = 100;
  down('KeyE'); run(20); down('KeyE',true); run(30); up('KeyE'); run(10);
  assert.ok(car.boosting && Math.abs(car.charge-88)<1e-8);
  const saved = car.charge;
  tap('KeyE'); run();
  assert.ok(!car.boosting && car.charge === saved);
  tap('KeyE'); run();
  assert.ok(car.boosting && car.charge < saved);
  run(500);
  assert.equal(car.charge,0);
  assert.ok(!car.boosting);
});
test('empty E cannot queue or retrigger after depletion and recharge', () => {
  const { car, down, up, run } = rig();
  car.vz = 15; down('KeyE'); run(); car.charge = 2; run();
  assert.equal(car.charge,2);
  up('KeyE'); down('KeyE'); run(20);
  assert.equal(car.charge,0);
  car.charge = 5; down('KeyE',true); run();
  assert.equal(car.charge,5);
});
test('blur and pause discard queued actions, held steering and throttle', () => {
  const { car, keys, down, events } = rig();
  down('KeyA'); down('KeyW'); down('KeyE'); events.dispatchEvent(new Event('blur'));
  keys.setEnabled(false); down('ShiftLeft'); keys.setEnabled(true);
  const a = keys.read(car,dt);
  assert.ok(!a.boostPressed && !a.drift && !a.left && !a.accelerate);
});
test('six ratios, rising revs, shift drops, downshifts, neutral and reverse without writing car', () => {
  const car = createCar(), box = new Transmission();
  const changes: number[] = [];
  let tick = 0, last = -100;
  function ramp(v: number) {
    const snapshot = Object.freeze({ ...car, vz:v });
    const change = box.update(snapshot, { ...idle, accelerate:v>0 }, dt);
    if (change) {
      assert.ok((tick-last)*dt >= gearbox.lockout);
      changes.push(change);
      last = tick;
    }
    tick++;
  }
  ramp(0); assert.equal(box.label,'N');
  for(let i=1;i<=240;i++) ramp(i/20);
  assert.ok(box.rpm > 5500);
  const before = box.rpm;
  for(let i=241;i<=280;i++) ramp(i/20);
  assert.equal(box.label,'2');
  assert.ok(box.rpm < before);
  for(let i=0;i<240;i++) ramp(12.3 + .2*Math.sin(i));
  assert.equal(box.label,'2');
  for(let i=250;i<=800;i++) ramp(i/20);
  assert.equal(box.label,'6');
  for(let i=800;i>=0;i--) ramp(i/20);
  assert.deepEqual(changes,[1,1,1,1,1,-1,-1,-1,-1,-1]);
  ramp(-3); assert.equal(box.label,'R');
});
test('idle and throttle load, overrun, real slip, braking, ice and deep snow', () => {
  const box = new Transmission(), car = createCar();
  box.update(car,idle,dt);
  assert.ok(box.rpm > 900);
  car.vz = 18;
  const coast = levels(car,idle);
  assert.equal(levels(car,{...idle,drift:true}).slide,0);
  for(let i=0;i<40;i++) box.update(car,{...idle,accelerate:true},dt);
  const loaded = box.load;
  for(let i=0;i<40;i++) box.update(car,idle,dt);
  assert.ok(coast.coast && box.load < loaded);
  assert.ok(levels(car,{...idle,brake:true}).roll > coast.roll);
  car.slip = .3;
  const snow = levels(car,idle);
  assert.ok(snow.slide > 0);
  car.surface='deep'; assert.ok(levels(car,idle).powder > snow.powder);
  car.surface='ice'; assert.ok(levels(car,idle).ice > 0);
});
