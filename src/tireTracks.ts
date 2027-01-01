import * as THREE from 'three';
import type { Car } from './physics.ts';
import { nearest } from './track.ts';
import { roadHeight } from './terrain.ts';

type Stamp = { x: number; z: number; length: number };
const CAPACITY = 5000;
export class TireTracks {
  readonly mesh: THREE.Mesh;
  private geometry = new THREE.BufferGeometry();
  private positions = new Float32Array(CAPACITY * 4 * 3);
  private intensity = new Float32Array(CAPACITY * 4 * 3);
  private uv = new Float32Array(CAPACITY * 8);
  private previous: (Stamp | undefined)[] = [];
  private cursor = 0;
  private count = 0;
  constructor () {
    const indices = new Uint32Array(CAPACITY * 6);
    for (let i = 0; i < CAPACITY; i++) {
      const v = i * 4;
      indices.set([v, v + 2, v + 1, v + 2, v + 3, v + 1], i * 6);
    }
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    const normals = new Float32Array(CAPACITY * 4 * 3);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.intensity, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    const relief = new Uint8Array(64 * 64 * 4);
    const tread = new Uint8Array(64 * 64 * 4);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const u = x / 63, v = y / 64;
      const edge = Math.min(1, Math.min(u, 1 - u) * 9);
      const phase = (v + Math.abs(u - .5) * .78) % 1;
      const groove = phase < .21 || Math.abs(u - .5) < .045 ? .35 : 1;
      const slope = phase < .07 ? -54 : phase > .21 && phase < .28 ? 54 : 0;
      relief.set([128 + slope * Math.sign(u - .5), 128 + slope, 235, 255], (y * 64 + x) * 4);
      tread.set([255, 255, 255, Math.round(255 * edge * groove)], (y * 64 + x) * 4);
    }
    const treadMap = new THREE.DataTexture(tread, 64, 64, THREE.RGBAFormat);
    const normalMap = new THREE.DataTexture(relief, 64, 64);
    for (const map of [treadMap, normalMap]) {
      map.wrapT = THREE.RepeatWrapping;
      map.generateMipmaps = true;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      map.magFilter = THREE.LinearFilter;
      map.needsUpdate = true;
    }
    this.geometry.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(this.geometry, new THREE.MeshStandardMaterial({
      vertexColors: true, color: 0x777987, map: treadMap, normalMap, roughnessMap: normalMap, roughness: .85, transparent: true, opacity: .43,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }
  clear() { this.previous = []; this.cursor = 0; this.count = 0; this.geometry.setDrawRange(0, 0); }
  update(car: Car) {
    const c = Math.cos(car.yaw), s = Math.sin(car.yaw);
    const start = this.cursor;
    let wheel = 0, changed = false;
    for (const x of [-0.96, 0.96]) for (const z of [-1.18, 1.18]) {
      const px = car.x + c * x + s * z, pz = car.z - s * x + c * z;
      const old = this.previous[wheel], road = nearest(px, pz);
      if (road.surface === 'ice' || road.distance > 12) { this.previous[wheel++] = undefined; continue; }
      if (!old) { this.previous[wheel++] = { x: px, z: pz, length: 0 }; continue; }
      const distance = Math.hypot(px - old.x, pz - old.z);
      if (distance < 0.45) { wheel++; continue; }
      if (distance < 2) {
        const slide = Math.min(1, Math.abs(car.slip) * 2);
        const width = .134 + .102 * slide;
        this.intensity.fill(1 - .74 * slide, this.cursor * 12, this.cursor * 12 + 12);
        const a = old.length / .156, b = (old.length + distance) / .156;
        this.uv.set([0, a, 1, a, 0, b, 1, b], this.cursor * 8);
        const dx = (pz - old.z) / distance * width, dz = -(px - old.x) / distance * width;
        const points = [[old.x - dx, old.z - dz], [old.x + dx, old.z + dz], [px - dx, pz - dz], [px + dx, pz + dz]];
        for (let j = 0; j < 4; j++) {
          const [tx, tz] = points[j];
          this.positions.set([tx, roadHeight(tx, tz) + 0.014, tz], (this.cursor * 4 + j) * 3);
        }
        this.cursor = (this.cursor + 1) % CAPACITY;
        this.count = Math.min(CAPACITY, this.count + 1); changed = true;
      }
      this.previous[wheel++] = { x: px, z: pz, length: old.length + distance };
    }
    if (changed) {
      // Upload only the new wheel quads, splitting a wrap at the pool boundary.
      for (const key of ['position','uv','color']) {
        const attr = this.geometry.getAttribute(key) as THREE.BufferAttribute;
        const stride = attr.itemSize * 4;
        const end = this.cursor < start ? CAPACITY : this.cursor;
        attr.addUpdateRange(start*stride,(end-start)*stride);
        if (end === CAPACITY && this.cursor) attr.addUpdateRange(0,this.cursor*stride);
        attr.needsUpdate = true;
      }
      this.geometry.setDrawRange(0, this.count * 6);
    }
  }
}
