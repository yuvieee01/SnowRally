import * as THREE from 'three';
import type { Actions, Car } from './physics.ts';
import { speed } from './physics.ts';
import { roadHeight } from './terrain.ts';

type Flake = { position: THREE.Vector3; velocity: THREE.Vector3; life: number; maxLife: number; size: number; ice: boolean; layer: number; ground: number };
const CAPACITY = 1850;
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
  constructor () {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('alpha', new THREE.BufferAttribute(this.opacity, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true,
      uniforms: { pointScale: { value: 500 } },
      vertexShader: `uniform float pointScale; attribute float size; attribute float alpha; varying float opacity; varying vec3 tint;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0);
          opacity = alpha * smoothstep(.58,2.8,-mv.z); tint = color;
          gl_PointSize = clamp(size * pointScale * projectionMatrix[1][1] / max(0.1, -mv.z), 1.0, 316.0);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float opacity; varying vec3 tint;
        void main() { float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
          vec2 q = gl_PointCoord * 16.;
          float wisp = sin(q.x+sin(q.y*.8))*cos(q.y)+.55*sin(q.x*2.41-q.y*1.43);
          float a = pow(max(0.,1.-r*r), 2.) * opacity * (.82+.19*wisp);
          if (a < 0.003) discard;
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
      position: new THREE.Vector3(), velocity: new THREE.Vector3(), life: 0, maxLife: 1, size: 0, ice: false, layer: 0, ground: 0,
    });
  }
  private exhaust = 0;
  // Paired condensation puffs from the parked car's tailpipes, in model metres.
  idle(root: THREE.Group, dt: number) {
    this.exhaust += dt * 15;
    while (this.exhaust >= 1) {
      this.exhaust--;
      for (const side of [-1, 1]) {
        const p = this.particles[this.cursor++ % CAPACITY];
        p.layer = 5;
        p.ice = false;
        p.position.set(side * .69, .26, -2.33).applyQuaternion(root.quaternion).add(root.position);
        p.ground = root.position.y;
        p.velocity.set(.1 + this.random() * .18, .14 + this.random() * .15, -1.5 - this.random() * .65)
          .applyQuaternion(root.quaternion);
        p.life = p.maxLife = 1.15 + this.random() * .55;
        p.size = .32 + this.random() * .21;
      }
    }
    this.advance(dt);
  }
  update(car: Car, input: Actions, dt: number, density: number, collision = 0) {
    const v = speed(car), c = Math.cos(car.yaw), s = Math.sin(car.yaw);
    const forward = car.vx * s + car.vz * c;
    const lateral = car.vx * c - car.vz * s;
    const slip = Math.min(1, Math.abs(lateral) * .11 + Math.abs(car.slip) * .84);
    const impact = Math.max(collision * 16, car.damage - this.lastDamage);
    this.lastDamage = car.damage;
    const mass = { ice: .12, deep: 1.55, compacted: .63, snow: 1 }[car.surface];
    const load = (input.accelerate ? 1 : .44) + (input.brake ? .44 : 0) + slip * 1.45;
    this.emission += (dt * v * 22 * load * mass + impact * 9) * density;
    const amount = Math.min(130, Math.floor(this.emission));
    this.emission %= 1;
    this.exhaust += Math.max(0, 1 - v / 9) * dt * density * 10;
    const vapour = Math.floor(this.exhaust);
    this.exhaust %= 1;
    for (let i = 0; i < amount + vapour; i++) {
      const p = this.particles[this.cursor++ % CAPACITY];
      const side = this.random() < .5 ? -1 : 1, r = this.random();
      const gas = i >= amount;
      p.layer = gas ? 4 : r < .51 ? 0 : r < .81 ? 1 : r < .94 ? 2 : 3;
      const cloud = p.layer === 1 || p.layer === 2 || gas;
      const x = side * (gas ? .69 : .96), z = gas ? -2.31 : this.random() < .74 ? -1.18 : 1.18;
      const px = car.x + c * x + s * z, pz = car.z - s * x + c * z;
      p.ground = roadHeight(px, pz);
      p.position.set(px, p.ground + (gas ? .22 : .055), pz);
      const spread = gas ? .1 : side * (1.52 + this.random() * (3.7 + 6.8 * slip)) - lateral * .57;
      const back = gas ? -1.28 : -Math.sign(forward || 1) * v * (.04 + this.random() * .23);
      const lift = gas ? .47 : (.54 + this.random()) * Math.min(4.2, v * .123 + collision * 3) * (1 + slip * .59);
      p.velocity.set(s * back + c * spread, lift, c * back - s * spread);
      p.maxLife = (p.layer === 2 ? 1.42 : cloud ? .69 : .35) * (.64 + this.random() * .82);
      p.life = p.maxLife;
      p.size = (gas ? .38 : p.layer === 2 ? 2.24 : cloud ? 1.53 : p.layer === 3 ? .012 : .034) * (.6 + this.random() * .88);
      p.ice = car.surface === 'ice';
    }
    this.advance(dt);
  }
  private advance(dt: number) {
    let active = 0;
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      const age = 1 - p.life / p.maxLife;
      const warm = p.layer === 5;
      const soft = p.layer === 1 || p.layer === 2 || p.layer === 4 || warm;
      if (soft) {
        if (!warm) p.velocity.y *= Math.exp(-2.4 * dt);
        p.velocity.x += Math.sin(p.position.z + age * 7) * dt;
      }
      p.velocity.y += (warm ? .28 : soft ? -.62 : -9.81) * dt;
      p.velocity.x *= Math.exp(-1.8 * dt); p.velocity.z *= Math.exp(-1.8 * dt);
      p.position.addScaledVector(p.velocity, dt);
      if (p.position.y < p.ground) { p.life = 0; continue; }
      p.position.toArray(this.positions, active * 3);
      this.sizes[active] = p.size * (soft ? .48 + age * 2.84 : 1 - age * .75);
      this.opacity[active] = (soft ? (p.layer === 2 ? .125 : .24) * (1 - age) ** 1.6 : .9 * (1 - age));
      const light = warm ? 1.55 : p.layer === 3 ? 1.54 : p.ice ? .53 : .77;
      this.colors[active * 3] = light * .91;
      this.colors[active * 3 + 1] = light * .95;
      this.colors[active * 3 + 2] = light;
      active++;
    }
    this.geometry.setDrawRange(0, active);
    for (const attribute of Object.values(this.geometry.attributes)) attribute.needsUpdate = true;
  }
  clear() { for (const p of this.particles) p.life = 0; this.geometry.setDrawRange(0, 0); this.exhaust = 0; this.emission = 0; this.lastDamage = 0; }
}

export function addHeadlights(root: THREE.Group) {
  const lights: THREE.SpotLight[] = [];
  const beams = new THREE.Group();
  const strength = { value: .035 };
  // Approximate illuminated mist with soft, tapered shells. Keep the dense
  // core narrower than the road light so each lens reads separately.
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { strength },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 n, eye; varying float along;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0);
        n = normalMatrix * normal; eye = -p.xyz;
        along = uv.y; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float strength; varying vec3 n, eye; varying float along;
      void main() {
        float edge = abs(dot(normalize(n), normalize(eye)));
        float fade = smoothstep(0.,.025,along) * (1.-smoothstep(.02,1.,along));
        gl_FragColor = vec4(1., .88, .68, strength * pow(edge, 4.) * fade * exp(-1.6*along)); }`,
  });
  const geometry = new THREE.CylinderGeometry(1.82, .105, 14, 32, 1, true);
  geometry.scale(1,1,.62);
  geometry.rotateX(Math.PI/2);
  geometry.translate(0,0,7);
  for (const side of [-1,1]) {
    const light = new THREE.SpotLight(0xffe4b6, 42.5, 25, .32, .82, 1.5);
    light.position.set(side*.702, .866, 2.25);
    light.target.position.copy(light.position).add(new THREE.Vector3(side*1.25,-.92,14));
    root.add(light, light.target);
    lights.push(light);
    const beam = new THREE.Mesh(geometry, beamMat);
    beam.position.copy(light.position);
    beam.lookAt(light.target.position);
    beams.add(beam);
  }
  root.add(beams);
  let intensity = 0;
  function setEvening(on:boolean) {
    strength.value=on ? .135 : .035;
    intensity=on ? 185 : 0;
    beams.visible=on;
    for(const light of lights){
      light.visible=on;
      light.intensity=intensity;
      light.distance=on ? 48 : 25;
      light.color.set(on ? 0xfff0d6 : 0xffe4b6);
    }
  }
  function isolate(hidden:boolean) {
    for (const light of lights) light.intensity = hidden ? 0 : intensity;
    beams.visible = !hidden && intensity > 0;
  }
  setEvening(false);
  return { lights, beams, setEvening, isolate, dispose() {
    geometry.dispose(); beamMat.dispose();
    for(const light of lights) light.dispose();
  } };
}
