import test from 'node:test';
import assert from 'node:assert/strict';
import { Driver } from '../src/driver.ts';
import { CONFIG } from '../src/config.ts';
import { stepCar } from '../src/physics.ts';
import { spawnAt } from '../src/track.ts';
import { createVehicle, secondVehicle } from '../src/rallyModel.ts';
import { VehicleAnimator } from '../src/vehicleAnimation.ts';

function session() {
  const events = new EventTarget();
  Object.assign(globalThis, { window: events });
  const a = new Driver(), b = new Driver();
  a.start('wasd'); b.start('arrows');
  for (const d of [a,b]) d.keyboard.setEnabled(true);
  const held = new Set<string>();
  function key(code: string, down = true, repeat = false) {
    if (down) held.add(code); else held.delete(code);
    const e = Object.assign(new Event(down ? 'keydown' : 'keyup', { cancelable: true }), {
      code, repeat, shiftKey: held.has('ShiftLeft') || held.has('ShiftRight')
    });
    events.dispatchEvent(e);
    return e.defaultPrevented;
  }
  function tap(code: string) { key(code); key(code,false); }
  function run(n = 1) { for (let i=0;i<n;i++) { a.tick(); b.tick(); } }
  return {a,b,key,tap,run,events};
}

test('simultaneous controls, separate drift latches, reset and focus loss', () => {
  const {a,b,key,tap,run,events} = session();
  key('KeyW'); run(25);
  assert.ok(a.car.vz > 0 && b.car.vz === 0);
  key('ArrowUp'); run(120);
  key('KeyD'); key('ArrowLeft'); tap('ShiftLeft'); run(45);
  assert.ok(a.car.steering < 0 && b.car.steering > 0);
  assert.ok(a.car.drift && a.car.xp > 0 && !b.car.drift && b.car.xp === 0);
  key('ShiftRight'); key('ShiftRight',true,true); key('ShiftRight',false); run(40);
  assert.ok(a.car.drift && b.car.drift);
  assert.ok(key('Backspace')); run();
  assert.ok(b.car.vz === 0 && !b.keyboard.drift.enabled && a.car.drift);
  tap('KeyR'); run();
  assert.ok(!a.car.drift && a.car.vz === 0 && b.car.vz > 0);
  events.dispatchEvent(new Event('blur')); run();
  assert.ok(!a.input.accelerate && !b.input.accelerate && !a.input.right && !b.input.left);
});

test('E and Enter spend and cancel independently, including repeated keydown', () => {
  const {a,b,key,tap,run} = session();
  a.car.vz = b.car.vz = 14;
  a.car.charge = b.car.charge = 60;
  key('Enter'); key('Enter',true,true); run(10);
  assert.ok(b.car.boosting && !a.car.boosting);
  key('Enter',false); tap('KeyE'); run(10);
  assert.ok(a.car.boosting && b.car.boosting);
  tap('Enter'); const retained = b.car.charge; run(10);
  assert.ok(a.car.boosting && !b.car.boosting && b.car.charge === retained);
  tap('KeyE'); run(); assert.ok(!a.car.boosting);
});

test('guide chords preserve previously armed states even across simulation ticks', () => {
  const {a,b,key,tap,run,events} = session();
  for (const scheme of ['wasd','solo'] as const) {
    a.start(scheme);
    tap('ShiftLeft');
    for (const code of ['ShiftLeft','ShiftRight']) {
      key(code); run(35); tap('Slash'); key(code,false); run();
      assert.ok(a.keyboard.drift.enabled && !b.keyboard.drift.enabled);
    }
  }
  Object.assign(events,{tagName:'INPUT'});
  assert.ok(!key('KeyW') && !key('Backspace')); run();
  assert.ok(!a.input.accelerate && !b.input.reset);
});

test('both drivers match direct approved physics at different frame groupings on snow and ice', () => {
  for (const rate of [30,60,120]) for (const t of [0,1]) {
    const {a,b,key,tap,run} = session();
    for (const d of [a,b]) Object.assign(d.car,spawnAt(t),{charge:40});
    const expected = {...a.car};
    key('KeyW');key('ArrowUp');
    for (let frame=0;frame<rate*3;frame++) {
      if (frame===rate) {tap('ShiftLeft');tap('ShiftRight');key('KeyA');key('ArrowLeft');}
      if (frame===2*rate) {tap('KeyE');tap('Enter');}
      for(let tick=0;tick<120/rate;tick++) {
        run();
        stepCar(expected,a.input,CONFIG.step,2);
        assert.deepEqual(a.car,expected); assert.deepEqual(b.car,expected);
      }
    }
  }
});

test('vehicle rig shares geometry but keeps independent wheel transforms and brake lamps', () => {
  const one = createVehicle(), two = secondVehicle(one);
  const {a,b} = session();
  a.car.vz = 12; a.car.steering = .3;
  new VehicleAnimator(one).update(a.car,{...a.input,brake:true},.04);
  new VehicleAnimator(two).update(b.car,b.input,.04);
  assert.notEqual(one.brake.emissiveIntensity,two.brake.emissiveIntensity);
  assert.notEqual(one.wheels[1].pivot.rotation.y,two.wheels[1].pivot.rotation.y);
  assert.notEqual(one.wheels[1].spin,two.wheels[1].spin);
  let brake = false;
  two.root.traverse(child => { if ('material' in child && child.material === two.brake) brake = true; });
  assert.ok(brake);
  const first = one.suspension.children[0].children[0], second = two.suspension.children[0].children[0];
  assert.ok('geometry' in first && 'geometry' in second && first.geometry === second.geometry);
});

test('recovery reuses temporary materials and frees them on exit without disposing paint',async()=>{
  const { ghostFinish }=await import('../src/rallyModel.ts');
  const rig=createVehicle();
  const ghost=ghostFinish(rig);
  const panel=rig.suspension.children[0].children[0] as import('three').Mesh;
  const original=panel.material;
  ghost(true);
  const temporary=panel.material as import('three').Material;
  let disposed=0;
  temporary.addEventListener('dispose',()=>disposed++);
  assert.notEqual(temporary,original);
  ghost(false);
  assert.equal(panel.material,original);
  ghost(true);
  assert.equal(panel.material,temporary);
  ghost.dispose();
  assert.equal(disposed,1);
  assert.equal(panel.material,original);
});
