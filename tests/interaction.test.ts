import test from 'node:test';
import assert from 'node:assert/strict';
import { Driver } from '../src/driver.ts';
import { Interaction, contact, type interactionDefaults } from '../src/interaction.ts';
import { nearest, spawnAt } from '../src/track.ts';
import { CONFIG } from '../src/config.ts';

function pair(options: Partial<typeof interactionDefaults> = {}) {
  const events = new EventTarget();
  Object.assign(globalThis, {window: events});
  const first = new Driver(), second = new Driver(), game = new Interaction(options);
  first.start('wasd'); second.start('arrows');
  for (const d of [first,second]) d.keyboard.setEnabled(true);
  const a = first.car, b = second.car;
  function run(count = 1) {
    let hits = 0;
    while (count--) if (game.step(first, second)) hits++;
    return hits;
  }
  function press(code: string) {
    events.dispatchEvent(Object.assign(new Event('keydown'), { code }));
  }
  function rear(speed: number) {
    Object.assign(a,{ x:150, z:0, vz:speed });
    Object.assign(b,{ x:150, z:4.48, vz:0 });
  }
  return {a,b,game,run,press,rear};
}

test('rear impact shares momentum, separates and lets the faster car push without repeated damage', () => {
  const {a,b,rear,run,press} = pair();
  rear(10);
  assert.equal(run(),1);
  assert.ok(b.vz > a.vz && a.vz > 0 && a.vz + b.vz <= 10);
  assert.ok(!contact(a,b));
  const damage = a.damage;
  press('KeyW');
  assert.equal(run(160),0);
  assert.ok(b.vz > 9 && b.z > 13 && !contact(a,b));
  assert.equal(a.damage,damage);
});

test('gentle push from rest can roll a stationary opponent', () => {
  const {b,rear,run,press} = pair();
  rear(0); press('KeyW');
  assert.equal(run(100),0);
  assert.ok(b.vz > 3 && b.damage === 0);
});

test('full boost head-on cannot tunnel, both drivers keep advancing after impact', () => {
  const {a,b,run,rear} = pair();
  rear(CONFIG.boostSpeed);
  b.z += .7; b.yaw = Math.PI; b.vz = -CONFIG.boostSpeed;
  assert.equal(run(),1);
  assert.ok(a.z < b.z && a.vz < 0 && b.vz > 0 && a.vz > -7);
  const gap = b.z-a.z;
  run(60); assert.ok(b.z-a.z > gap);
  rear(30); b.yaw = 0;
  assert.equal(run(),1);
  run(370); rear(30);
  assert.equal(run(),1);
});

test('oblique side strike against bank has bounded yaw and separation', () => {
  const {a,b,run} = pair();
  Object.assign(a,{x:159.7,z:1,yaw:Math.PI/2,vx:14});
  b.x = 162.99;
  assert.equal(run(),1);
  assert.ok(!contact(a,b) && b.vx > 0 && Math.abs(b.yawRate) > 0 && Math.abs(b.yawRate) <= .65);
  assert.ok(nearest(b.x,b.z).distance <= CONFIG.boundary);
});

test('collision and damage switches are independent including wall impacts', () => {
  const off = pair({collisions:false});
  off.rear(10); off.run();
  assert.ok(off.b.vz === 0 && off.a.damage === 0);
  const {a,b,run,rear} = pair({damage:false});
  rear(12); assert.equal(run(),1);
  assert.ok(b.vz > 0 && !a.damage && !b.damage);
  Object.assign(a,{x:162.99,vx:20,yaw:Math.PI/2});
  run(); assert.ok(a.vx < 0 && !a.damage);
});

test('manual recovery keeps XP and track location, charges only its owner and waits for clearance', () => {
  const {a,b,game,press,run} = pair();
  Object.assign(a,spawnAt(1),{safeT:1,charge:80,xp:120,boosting:true,yaw:0});
  b.charge = 40;
  press('KeyR'); run();
  assert.equal(a.yaw,spawnAt(1).yaw);
  assert.ok(nearest(a.x,a.z).distance < 2 && a.surface === 'ice');
  assert.ok(a.charge === 60 && b.charge === 40 && a.xp === 120 && !a.boosting);
  run(239); assert.ok(game.ghost[0]);
  Object.assign(b,{x:a.x,z:a.z,yaw:a.yaw});
  run(45); assert.ok(game.ghost[0] && !a.damage && !b.damage);
  Object.assign(b,spawnAt(0)); run(); assert.equal(game.ghost[0],0);
});

test('automatic recovery preserves reserve and XP, with wall collision still active while ghosted', () => {
  const {a,b,game,run,rear} = pair();
  rear(20); Object.assign(b,{damage:96,xp:100,charge:56});
  run();
  assert.ok(game.ghost[1] && !game.ghost[0] && !b.damage && a.damage > 0);
  assert.ok(!b.vz && b.charge === 56 && b.xp === 100);
  Object.assign(b,{x:162.99,vx:14,yaw:Math.PI/2});
  run(); assert.ok(b.vx < 0 && game.ghost[1]);
});

test('threshold wall recovery and simultaneous resets leave distinct protected lanes', () => {
  const {a,b,run,press,game} = pair();
  Object.assign(a,{x:162.99,vx:14,yaw:Math.PI/2,damage:98,charge:50});
  run(); assert.ok(game.ghost[0] && !a.damage && a.charge === 50);
  press('Backspace'); press('KeyR'); run();
  assert.ok(game.ghost.every(Boolean) && !contact(a,b));
});

test('escaped car returns to last safe section with no charge loss and avoids occupied lane', () => {
  const {a,b,run,game} = pair();
  Object.assign(a,{x:0,z:0,safeT:0,charge:64,xp:11});
  b.x = 151.72;
  run();
  assert.ok(game.ghost[0] && !contact(a,b,.2));
  assert.ok(a.charge === 64 && a.xp === 11 && a.z === 0 && a.yaw === 0);
});

test('parallel driving without contact matches a single driver at different render rates', () => {
  for (const hz of [30,60,120]) {
    const {a,b,run,press} = pair();
    const solo = new Driver();
    solo.start('solo',{...a});
    solo.keyboard.setEnabled(true);
    press('KeyW'); press('ArrowUp');
    for (let frame=0; frame<hz; frame++) {
      assert.equal(run(120/hz),0);
      for (let tick=0;tick<120/hz;tick++) solo.tick();
      assert.deepEqual(a,solo.car);
      assert.equal(a.vz,b.vz);
    }
  }
});
