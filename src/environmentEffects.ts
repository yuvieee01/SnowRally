import * as THREE from 'three';
import type { Actions, Car } from './physics.ts';
import { speed } from './physics.ts';
import { roadHeight } from './terrain.ts';

type Flake = { position: THREE.Vector3; velocity: THREE.Vector3; life: number; maxLife: number; size: number; ice: boolean };
const CAPACITY = 900;
export class SnowSpray {
  readonly mesh: THREE.Points;
  private particles: Flake[] = [];
  private cursor = 0;
  private emission = 0;
  private lastDamage = 0;
  private geometry = new THREE.BufferGeometry();
  private positions = new Float32Array(CAPACITY * 3);
  private sizes = new Float32Array(CAPACITY);
  private opacity = new Float32Array(CAPACITY);
  private colors = new Float32Array(CAPACITY * 3);
  private random = Math.random;
  constructor() {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('alpha', new THREE.BufferAttribute(this.opacity, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true,
      uniforms: { pointScale: { value: 500 } },
      vertexShader: `uniform float pointScale; attribute float size; attribute float alpha; varying float opacity; varying vec3 tint;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0);
          opacity = alpha; tint = color;
          gl_PointSize = clamp(size * pointScale * projectionMatrix[1][1] / max(0.1, -mv.z), 1.0, 36.0);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float opacity; varying vec3 tint;
        void main() { float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
          float a = (1.0 - smoothstep(0.25, 1.0, r)) * opacity;
          if (a < 0.015) discard;
          gl_FragColor = vec4(tint, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Points(this.geometry, material);
    this.mesh.frustumCulled = false;
    const drawingSize = new THREE.Vector2();
    this.mesh.onBeforeRender = renderer => {
      renderer.getDrawingBufferSize(drawingSize);
      material.uniforms.pointScale.value = drawingSize.y * 0.5;
    };
    this.geometry.setDrawRange(0, 0);
    for (let i = 0; i < CAPACITY; i++) this.particles.push({
      position: new THREE.Vector3(), velocity: new THREE.Vector3(), life: 0, maxLife: 1, size: 0, ice: false,
    });
  }
  update(car: Car, input: Actions, dt: number, density: number) {
    const v = speed(car), c = Math.cos(car.yaw), s = Math.sin(car.yaw);
    const forward = car.vx * s + car.vz * c;
    const impact = Math.max(0, car.damage - this.lastDamage);
    this.lastDamage = car.damage;
    const rate = v * (input.accelerate ? 7.2 : 2.4) + (car.drift ? v * 12 : 0) + (input.brake ? v * 2 : 0);
    const surfaceFactor = car.surface === 'ice' ? 0.18 : 1;
    this.emission += (rate * surfaceFactor * dt + impact * 7) * density;
    const amount = Math.min(100, Math.floor(this.emission));
    this.emission -= amount;
    for (let i = 0; i < amount; i++) {
      const p = this.particles[this.cursor++ % CAPACITY];
      const side = this.random() < 0.5 ? -1 : 1;
      const x = side * 0.96, z = this.random() < 0.5 ? -1.18 : 1.18;
      const px = car.x + c * x + s * z, pz = car.z - s * x + c * z;
      p.position.set(px, roadHeight(px, pz) + 0.06, pz);
      const spread = (this.random() - 0.5) * (car.drift ? 7 : 3);
      const back = -Math.sign(forward || 1) * v * (0.2 + this.random() * 0.5);
      p.velocity.set(s * back + c * spread, 1 + this.random() * Math.min(5, v * 0.22), c * back - s * spread);
      p.maxLife = 0.35 + this.random() * 0.65; p.life = p.maxLife;
      p.size = 0.025 + this.random() * (car.drift ? 0.14 : 0.065);
      p.ice = car.surface === 'ice';

    }
    let active = 0;
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.velocity.y -= 9.8 * dt;
      p.velocity.x *= Math.exp(-1.8 * dt); p.velocity.z *= Math.exp(-1.8 * dt);
      p.position.addScaledVector(p.velocity, dt);
      if (p.position.y < 0) { p.life = 0; continue; }
      this.positions.set([p.position.x, p.position.y, p.position.z], active * 3);
      this.sizes[active] = p.size * Math.min(1, p.life * 4);
      this.opacity[active] = Math.min(0.85, p.life * 4);
      this.colors.set(p.ice ? [0.5, 0.75, 0.88] : [0.83, 0.91, 0.96], active * 3);
      active++;
    }
    this.geometry.setDrawRange(0, active);
    for (const attribute of Object.values(this.geometry.attributes)) attribute.needsUpdate = true;
  }
  clear() { for (const p of this.particles) p.life = 0; this.geometry.setDrawRange(0, 0); this.emission = 0; this.lastDamage = 0; }
}

export function addHeadlights(root: THREE.Group) {
  const light = new THREE.SpotLight(0xffe4b6, 85, 25, Math.PI / 8, 0.7, 1.5);
  light.position.set(0, 0.95, 1.8);
  const target = new THREE.Object3D(); target.position.set(0, 0.1, 15);
  root.add(light, target); light.target = target;
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe5b9, emissive: 0xffd798, emissiveIntensity: 2 });
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 n; varying vec3 eye; varying float along;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0);
        n = normalize(normalMatrix * normal); eye = normalize(-p.xyz);
        along = uv.y; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 n; varying vec3 eye; varying float along;
      void main() { float edge = pow(abs(dot(normalize(n), normalize(eye))), 0.65);
        float fade = sin(clamp(along, 0.0, 1.0) * 3.14159);
        gl_FragColor = vec4(1.0, 0.78, 0.48, edge * fade * 0.28); }`,
  });
  const beams = new THREE.Group();
  for (const x of [-0.62, 0.62]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.06), lampMat);
    lamp.position.set(x, 0.96, 1.85); root.add(lamp);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 0.06, 12, 20, 1, true), beamMat);
    beam.rotation.x = Math.PI / 2 + 0.055;
    beam.position.set(x, 0.63, 7.85);
    beams.add(beam);
  }
  root.add(beams);
  return { light, beams };
}
