import * as THREE from 'three';
import type { Car } from './physics.ts';
import { nearest } from './track.ts';
import { roadHeight } from './terrain.ts';

type Stamp = { x: number; z: number; yaw: number };
const CAPACITY = 5000;
export class TireTracks {
  readonly mesh: THREE.Mesh;
  private geometry = new THREE.BufferGeometry();
  private positions = new Float32Array(CAPACITY * 4 * 3);
  private previous: (Stamp | undefined)[] = [];
  private cursor = 0;
  private count = 0;
  constructor() {
    const indices = new Uint32Array(CAPACITY * 6);
    for (let i = 0; i < CAPACITY; i++) {
      const v = i * 4;
      indices.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
    }
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    const normals = new Float32Array(CAPACITY * 4 * 3);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    const uv = new Float32Array(CAPACITY * 4 * 2);
    for (let i = 0; i < CAPACITY; i++) uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8);
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const tread = new Uint8Array(64 * 64 * 4);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const u = x / 63, v = y / 64;
      const edge = Math.min(1, Math.min(u, 1 - u) * 9);
      const groove = ((v + Math.abs(u - 0.5) * 0.7) % 1) < 0.22 ? 0.4 : 1;
      tread.set([255, 255, 255, Math.round(255 * edge * groove)], (y * 64 + x) * 4);
    }
    const treadMap = new THREE.DataTexture(tread, 64, 64, THREE.RGBAFormat);
    treadMap.magFilter = THREE.LinearFilter; treadMap.minFilter = THREE.LinearFilter; treadMap.needsUpdate = true;
    this.geometry.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(this.geometry, new THREE.MeshStandardMaterial({
      color: 0xa2b6c0, map: treadMap, roughness: 0.68, transparent: true, opacity: 0.34,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }
  clear() { this.previous = []; this.cursor = 0; this.count = 0; this.geometry.setDrawRange(0, 0); }
  update(car: Car) {
    const c = Math.cos(car.yaw), s = Math.sin(car.yaw);
    let wheel = 0, changed = false;
    for (const x of [-0.96, 0.96]) for (const z of [-1.18, 1.18]) {
      const px = car.x + c * x + s * z, pz = car.z - s * x + c * z;
      const old = this.previous[wheel], road = nearest(px, pz);
      if (road.surface === 'ice' || road.distance > 12) { this.previous[wheel++] = undefined; continue; }
      if (!old) { this.previous[wheel++] = { x: px, z: pz, yaw: car.yaw }; continue; }
      const distance = Math.hypot(px - old.x, pz - old.z);
      if (distance < 0.45) { wheel++; continue; }
      if (distance < 2) {
        const dx = (pz - old.z) / distance * 0.12, dz = -(px - old.x) / distance * 0.12;
        const points = [[old.x - dx, old.z - dz], [old.x + dx, old.z + dz], [px - dx, pz - dz], [px + dx, pz + dz]];
        for (let j = 0; j < 4; j++) {
          const [tx, tz] = points[j];
          this.positions.set([tx, roadHeight(tx, tz) + 0.014, tz], (this.cursor * 4 + j) * 3);
        }
        this.cursor = (this.cursor + 1) % CAPACITY;
        this.count = Math.min(CAPACITY, this.count + 1); changed = true;
      }
      this.previous[wheel++] = { x: px, z: pz, yaw: car.yaw };
    }
    if (changed) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.setDrawRange(0, this.count * 6);
    }
  }
}
