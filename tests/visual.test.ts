import test from 'node:test';
import assert from 'node:assert/strict';
import { createVehicle } from '../src/rallyModel.ts';
import { VehicleAnimator, WHEEL_RADIUS } from '../src/vehicleAnimation.ts';
import { SnowSpray } from '../src/environmentEffects.ts';
import { TireTracks } from '../src/tireTracks.ts';
import { roadHeight } from '../src/terrain.ts';
import { createCar } from '../src/physics.ts';

const idle = { accelerate: false, brake: false, left: false, right: false, drift: false, boost: false, reset: false };

test('visual suspension follows all four road contacts and braking only changes light output', () => {
  const rig = createVehicle(), animator = new VehicleAnimator(rig);
  const car = Object.freeze(createCar());
  animator.update(car, idle, 1 / 60);
  const running = rig.brake.emissiveIntensity;
  animator.update(car, { ...idle, brake: true }, 1 / 60);
  assert.ok(rig.brake.emissiveIntensity > running);
  assert.deepEqual(rig.wheels.map(w => [w.x, w.z]), [[-.96, -1.18], [-.96, 1.18], [.96, -1.18], [.96, 1.18]]);
  for (const wheel of rig.wheels) {
    const y = rig.root.position.y + wheel.pivot.position.y - WHEEL_RADIUS;
    assert.ok(Math.abs(y - roadHeight(car.x + wheel.x, car.z + wheel.z)) < 1e-6);
  }
});

test('sliding widens wheel impressions, ice and recovery leave no connecting stripe', () => {
  const tracks = new TireTracks(), car = createCar();
  tracks.update(car);
  car.z += 1;
  tracks.update(car);
  car.slip = .5;
  car.z += 1;
  tracks.update(car);
  const pos = tracks.mesh.geometry.attributes.position;
  assert.ok(pos.getX(17) - pos.getX(16) > pos.getX(1) - pos.getX(0));
  const count = tracks.mesh.geometry.drawRange.count;
  car.z += 10;
  tracks.update(car);
  assert.equal(tracks.mesh.geometry.drawRange.count, count);
  tracks.clear();
  car.x = 0; car.z = 93;
  tracks.update(car);
  car.x += 1;
  tracks.update(car);
  assert.equal(tracks.mesh.geometry.drawRange.count, 0);
});

test('spray stays within its pool, clears on restart and reads a frozen car state', () => {
  const spray = new SnowSpray();
  const car = Object.freeze({ ...createCar(), vx: 11, vz: 23, slip: .5 });
  for (let i = 0; i < 65; i++) spray.update(car, idle, 1 / 60, 1);
  const geo = spray.mesh.geometry;
  assert.ok(geo.drawRange.count > 0 && geo.drawRange.count <= geo.attributes.position.count);
  assert.ok(geo.attributes.position.array.every(Number.isFinite));
  spray.clear();
  assert.equal(geo.drawRange.count, 0);
});

test('menu exhaust rises from both tailpipes and clears when driving starts', () => {
  const spray = new SnowSpray();
  const { root } = createVehicle();
  root.position.set(150, 0, 0);
  spray.idle(root, 1 / 15);
  const geometry = spray.mesh.geometry;
  assert.equal(geometry.drawRange.count, 2);
  const points = geometry.getAttribute('position');
  assert.ok(points.getX(0) < 150 && points.getX(1) > 150);
  assert.ok(points.getZ(0) < -2.32 && points.getY(0) > .26);
  const initialHeight = points.getY(0);
  for (let i = 0; i < 30; i++) spray.idle(root, 1 / 60);
  assert.ok(points.getY(0) > initialHeight);
  spray.clear();
  assert.equal(geometry.drawRange.count, 0);
});
