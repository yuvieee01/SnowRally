import * as THREE from 'three';
import type { Actions, Car } from './physics.ts';
import { roadHeight } from './terrain.ts';

export const WHEEL_RADIUS = 0.4;
export type WheelRig = {
  pivot: THREE.Group;
  roller: THREE.Group;
  x: number;
  z: number;
  front: boolean;
  spin: number;
};
export function createWheel(x: number, z: number, rubber: THREE.Material, hubMaterial: THREE.Material): WheelRig {
  const pivot = new THREE.Group(), roller = new THREE.Group();
  pivot.name = (z > 0 ? 'front' : 'rear') + (x > 0 ? '-left' : '-right') + '-steering-pivot';
  roller.name = 'wheel-axle';
  pivot.position.set(x, 0.46, z);
  pivot.add(roller);
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.28, 24), rubber);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  roller.add(tire);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.295, 16), hubMaterial);
  hub.rotation.z = Math.PI / 2;
  roller.add(hub);
  // Dark gaps and asymmetric spokes make rotation legible from either side.
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.302, 0.07, 0.32), rubber);
    spoke.rotation.x = i * Math.PI * 2 / 5;
    roller.add(spoke);
  }
  const marker = new THREE.Mesh(new THREE.BoxGeometry(0.305, 0.08, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xffa84d, roughness: 0.7 }));
  marker.position.set(0, 0.26, 0);
  roller.add(marker);
  return { pivot, roller, x, z, front: z > 0, spin: 0 };
}

export type VehicleRig = { root: THREE.Group; suspension: THREE.Group; wheels: WheelRig[] };
const approach = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));
export class VehicleAnimator {
  private steering = 0;
  private lastForward = 0;
  private lastYaw = 0;
  private initialized = false;
  private impact = 0;
  private lastDamage = 0;
  private rig: VehicleRig;
  constructor(rig: VehicleRig) { this.rig = rig; }
  reset() {
    this.initialized = false; this.steering = 0; this.impact = 0; this.lastDamage = 0;
    for (const w of this.rig.wheels) { w.spin = 0; w.roller.rotation.x = 0; w.pivot.rotation.y = 0; }
    this.rig.suspension.rotation.set(0, 0, 0);
    this.rig.suspension.position.y = 0.75;
  }
  update(car: Car, input: Actions, dt: number) {
    const sin = Math.sin(car.yaw), cos = Math.cos(car.yaw);
    const forward = car.vx * sin + car.vz * cos;
    const lateral = car.vx * cos - car.vz * sin;
    if (!this.initialized) { this.lastForward = forward; this.lastYaw = car.yaw; this.initialized = true; }
    const yawDelta = Math.atan2(Math.sin(car.yaw - this.lastYaw), Math.cos(car.yaw - this.lastYaw));
    const acceleration = (forward - this.lastForward) / Math.max(dt, 0.001);
    const yawRate = yawDelta / Math.max(dt, 0.001);
    if (car.damage > this.lastDamage) this.impact = Math.min(1, (car.damage - this.lastDamage) / 20);
    this.lastDamage = car.damage;
    this.impact *= Math.exp(-7 * dt);
    const requested = Number(input.left) - Number(input.right);
    const slip = Math.atan2(lateral * Math.sign(forward || 1), Math.max(4, Math.abs(forward)));
    const target = car.drift ? THREE.MathUtils.clamp(requested * 0.3 + slip * 0.9, -0.65, 0.65) : requested * 0.55;
    this.steering = approach(this.steering, target, 12, dt);
    const heights = this.rig.wheels.map(w => {
      const x = car.x + cos * w.x + sin * w.z;
      const z = car.z - sin * w.x + cos * w.z;
      return roadHeight(x, z);
    });
    const average = heights.reduce((a, b) => a + b, 0) / heights.length;
    this.rig.root.position.set(car.x, average - 0.06, car.z);
    this.rig.root.rotation.y = car.yaw;
    for (let i = 0; i < this.rig.wheels.length; i++) {
      const w = this.rig.wheels[i];
      const steer = w.front ? this.steering : 0;
      w.pivot.rotation.y = steer;
      w.pivot.position.y = 0.46 + heights[i] - average;
      // Contact velocity at each wheel includes the vehicle's yaw rate.
      const localX = lateral + yawRate * w.z;
      const localZ = forward - yawRate * w.x;
      const rollingSpeed = localX * Math.sin(steer) + localZ * Math.cos(steer);
      w.spin = (w.spin + rollingSpeed * dt / WHEEL_RADIUS) % (Math.PI * 2);
      w.roller.rotation.x = w.spin;
    }
    const front = (heights[1] + heights[3]) / 2, rear = (heights[0] + heights[2]) / 2;
    const left = (heights[2] + heights[3]) / 2, right = (heights[0] + heights[1]) / 2;
    const terrainPitch = -Math.atan2(front - rear, 2.36);
    const terrainRoll = Math.atan2(left - right, 1.92);
    const pitch = THREE.MathUtils.clamp(terrainPitch - acceleration * 0.003 + this.impact * 0.045, -0.08, 0.09);
    const roll = THREE.MathUtils.clamp(terrainRoll + yawRate * forward * 0.002, -0.09, 0.09);
    this.rig.suspension.rotation.x = approach(this.rig.suspension.rotation.x, pitch, 7, dt);
    this.rig.suspension.rotation.z = approach(this.rig.suspension.rotation.z, roll, 7, dt);
    this.rig.suspension.position.y = approach(this.rig.suspension.position.y, 0.75 - this.impact * 0.035, 8, dt);
    this.lastForward = forward;
    this.lastYaw = car.yaw;
  }
}
