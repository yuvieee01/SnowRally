import test from 'node:test';
import assert from 'node:assert/strict';
import { createHud, hudMarkup } from '../src/hud.ts';
import { createCar } from '../src/physics.ts';
import { Transmission } from '../src/transmission.ts';

test('cluster maps live telemetry, distinguishes armed from sliding and clears feedback', () => {
  // Use only IDs present in the actual SVG and HTML template.
  const nodes = new Map();
  for (const [,id] of hudMarkup.matchAll(/id="([^"]+)"/g)) {
    const classes = new Set<string>();
    nodes.set(id, {
      classes, style: {}, children: [], animate() {}, getAnimations: () => [],
      setAttribute() {},
      classList: {
        toggle(name: string, on: boolean) { if (on) classes.add(name); else classes.delete(name); },
        remove(name: string) { classes.delete(name); }
      }
    });
  }
  const get = (id: string) => nodes.get(id);
  Object.assign(globalThis, { document: { getElementById: get } });
  const hud = createHud(), box = new Transmission(), car = createCar();
  box.gear = 3; box.rpm = 5600;
  car.charge = 63;
  hud.update(car,25,box,true,.016);
  assert.equal(get('speed').textContent,'90');
  assert.equal(get('gear').textContent,'3');
  assert.equal(get('rpm').style.strokeDasharray,'70 100');
  assert.equal(get('boost').textContent,'BOOST 63%');
  assert.equal(get('drift-indicator').textContent,'DRIFT READY');
  car.boosting = car.drift = true;
  car.xp = 12.5;
  hud.update(car,25,box,true,.016);
  assert.equal(get('drift-indicator').textContent,'DRIFT ACTIVE');
  assert.ok(get('charge').classes.has('firing'));
  assert.equal(get('xp').textContent,'+12 DRIFT XP');
  car.boosting = car.drift = false;
  hud.update(car,25,box,false,0);
  assert.ok(!get('charge').classes.has('firing'));
  assert.ok(!get('drift-indicator').classes.has('visible'));
  assert.ok(get('xp').classes.has('visible'));
  hud.update(car,25,box,false,1.5);
  assert.ok(!get('xp').classes.has('visible'));
  hud.reset(0);
  assert.equal(get('xp').textContent,'');
});
