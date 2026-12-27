import * as THREE from 'three';
import { CONFIG } from './config.ts';
import { center, tangent, nearest, surfaceAt, TAU } from './track.ts';

function randomGenerator(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function createWorld(scene: THREE.Scene) {
  const random = randomGenerator(4371);
  scene.background = new THREE.Color(0xb5cbd8);
  scene.fog = new THREE.FogExp2(0xb5cbd8, 0.0029);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(850, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x42769a) },
        horizon: { value: new THREE.Color(0xd5dce0) },
        low: { value: new THREE.Color(0xa9c3d2) },
      },
      vertexShader: `varying vec3 direction;
        void main() { direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 low; varying vec3 direction;
        void main() { float h = normalize(direction).y;
          vec3 c = mix(horizon, top, smoothstep(0.0, 0.65, h));
          c = mix(c, low, 1.0 - smoothstep(-0.45, 0.0, h));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
  );
  scene.add(sky);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshStandardMaterial({ color: 0xdbe6ec, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // A continuous ribbon follows the same centerline queried by the simulation.
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const segments = 720;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments * TAU;
    const p = center(t), d = tangent(t);
    const ice = surfaceAt(t) === 'ice';
    for (const side of [-1, 1]) {
      positions.push(p.x + d.z * CONFIG.roadWidth * side, 0.055, p.z - d.x * CONFIG.roadWidth * side);
      const color = new THREE.Color(ice ? 0x86afc2 : 0xb3c4ce);
      color.multiplyScalar(0.96 + random() * 0.05);
      colors.push(color.r, color.g, color.b);
    }
    if (i < segments) {
      const n = i * 2;
      indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
  }
  const roadGeometry = new THREE.BufferGeometry();
  roadGeometry.setIndex(indices);
  roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  roadGeometry.computeVertexNormals();
  const road = new THREE.Mesh(roadGeometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.62, side: THREE.DoubleSide,
  }));
  road.receiveShadow = true;
  scene.add(road);
  // Snow berms visually mark the collision boundary.
  const bermGeometry = new THREE.SphereGeometry(1, 7, 5);
  const berms = new THREE.InstancedMesh(bermGeometry, new THREE.MeshStandardMaterial({ color: 0xe4edf1, roughness: 1 }), 900);
  const dummy = new THREE.Object3D();
  let bi = 0;
  for (let i = 0; i < 450; i++) {
    const t = i / 450 * TAU, p = center(t), d = tangent(t);
    for (const side of [-1, 1]) {
      const offset = (CONFIG.boundary + 1 + random() * 0.8) * side;
      dummy.position.set(p.x + d.z * offset, 0.06, p.z - d.x * offset);
      dummy.rotation.set(0, Math.atan2(d.x, d.z), 0);
      dummy.scale.set(1.6 + random(), 0.45 + random() * 0.65, 2.7 + random() * 1.3);
      dummy.updateMatrix(); berms.setMatrixAt(bi++, dummy.matrix);
    }
  }
  berms.receiveShadow = true;
  scene.add(berms);

  // Instanced conifers keep forest draw calls bounded.
  const trees: { x: number; z: number; h: number; angle: number }[] = [];
  for (let i = 0; i < 7200 && trees.length < 1900; i++) {
    const x = (random() - 0.5) * 850, z = (random() - 0.5) * 750;
    if (nearest(x, z).distance < 22 + random() * 8) continue;
    trees.push({ x, z, h: 5 + random() * 10, angle: random() * TAU });
  }
  // Layered, irregular boughs with snow on their upper slopes.
  const treePositions: number[] = [], treeColors: number[] = [];
  const foliage = new THREE.Color(0x315c4d), snow = new THREE.Color(0xcbdcd8);
  function treeTriangle(a: number[], b: number[], c: number[], color: THREE.Color) {
    treePositions.push(...a, ...b, ...c);
    for (let n = 0; n < 3; n++) treeColors.push(color.r, color.g, color.b);
  }
  for (let tier = 0; tier < 5; tier++) {
    const bottom = 0.04 + tier * 0.155;
    const radius = 0.27 * (1 - tier * 0.145);
    const tip = Math.min(1.05, bottom + 0.41);
    const ring: number[][] = [], snowRing: number[][] = [];
    for (let j = 0; j < 9; j++) {
      const a = j / 9 * TAU + tier * 0.44;
      const r = radius * (0.85 + random() * 0.25);
      ring.push([Math.cos(a) * r, bottom + random() * 0.035, Math.sin(a) * r]);
      const sr = r * (0.62 + random() * 0.18);
      snowRing.push([Math.cos(a) * sr, bottom + (tip - bottom) * 0.3, Math.sin(a) * sr]);
    }
    for (let j = 0; j < 9; j++) {
      const k = (j + 1) % 9, peak = [0, tip, 0];
      treeTriangle(ring[j], snowRing[j], ring[k], foliage);
      treeTriangle(ring[k], snowRing[j], snowRing[k], foliage);
      treeTriangle(snowRing[j], peak, snowRing[k], snow);
    }
  }
  const treeGeometry = new THREE.BufferGeometry();
  treeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(treePositions, 3));
  treeGeometry.setAttribute('color', new THREE.Float32BufferAttribute(treeColors, 3));
  treeGeometry.computeVertexNormals();
  const forest = new THREE.InstancedMesh(treeGeometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide,
  }), trees.length);
  trees.forEach((tree, i) => {
    dummy.position.set(tree.x, 0, tree.z);
    dummy.rotation.set(0, tree.angle, 0);
    dummy.scale.setScalar(tree.h);
    dummy.updateMatrix(); forest.setMatrixAt(i, dummy.matrix);
  });
  scene.add(forest);

  // Irregular radial ridges form a varied, faceted alpine skyline.
  const mountainMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide,
  });
  const rockColor = new THREE.Color(0x8299a8), peakColor = new THREE.Color(0xe3eaf0);
  for (let i = 0; i < 26; i++) {
    const angle = i / 26 * TAU, radius = 530 + random() * 90;
    const width = 80 + random() * 75, height = 75 + random() * 95;
    const verts: number[] = [], cols: number[] = [];
    const rings: number[][][] = [];
    const peakX = (random() - 0.5) * width * 0.6;
    const peakZ = (random() - 0.5) * width * 0.6;
    for (let level = 0; level < 5; level++) {
      const u = level / 4, ring: number[][] = [];
      for (let j = 0; j < 11; j++) {
        const a = j / 11 * TAU;
        const r = width * (1 - u) * (0.7 + random() * 0.45);
        ring.push([Math.cos(a) * r + peakX * u, height * u + (level === 0 || level === 4 ? 0 : (random() - 0.5) * height * 0.19), Math.sin(a) * r + peakZ * u]);
      }
      rings.push(ring);
    }
    function face(a: number[], b: number[], c: number[], u: number) {
      verts.push(...a, ...b, ...c);
      const color = rockColor.clone().lerp(peakColor, Math.min(1, Math.max(0, u * 1.3 + (random() - 0.5) * 0.45)));
      for (let n = 0; n < 3; n++) cols.push(color.r, color.g, color.b);
    }
    for (let level = 0; level < 4; level++) for (let j = 0; j < 11; j++) {
      const k = (j + 1) % 11;
      face(rings[level][j], rings[level + 1][j], rings[level][k], level / 4);
      face(rings[level][k], rings[level + 1][j], rings[level + 1][k], (level + 0.5) / 4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geometry.computeVertexNormals();
    const mountain = new THREE.Mesh(geometry, mountainMaterial);
    mountain.position.set(Math.sin(angle) * radius, -8, Math.cos(angle) * radius);
    scene.add(mountain);
  }
  const hemi = new THREE.HemisphereLight(0xd8eaff, 0x8299a8, 2.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffdfb2, 2.6);
  sun.position.set(-100, 130, 75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -36; sun.shadow.camera.right = 36;
  sun.shadow.camera.top = 36; sun.shadow.camera.bottom = -36;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 350;
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  return { sun, sky };
}

export function createVehicle() {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xe6522e, roughness: 0.35, metalness: 0.28 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x17232b, roughness: 0.75 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x294455, roughness: 0.22, metalness: 0.4 });
  const white = new THREE.MeshStandardMaterial({ color: 0xece5d4, roughness: 0.45 });
  function box(w: number, h: number, l: number, x: number, y: number, z: number, mat: THREE.Material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
    car.add(mesh); return mesh;
  }
  // Tapered cross sections give the placeholder a sloping hood and hatch.
  function shell(sections: { z: number; bottom: number; top: number; width: number; upper: number }[], mat: THREE.Material) {
    const vertices: number[] = [], triangles: number[] = [];
    for (const s of sections) {
      vertices.push(-s.width, s.bottom, s.z, s.width, s.bottom, s.z,
        s.upper, s.top, s.z, -s.upper, s.top, s.z);
    }
    triangles.push(0, 2, 1, 0, 3, 2);
    for (let i = 0; i < sections.length - 1; i++) {
      for (let j = 0; j < 4; j++) {
        const a = i * 4 + j, b = i * 4 + (j + 1) % 4;
        triangles.push(a, b, a + 4, b, b + 4, a + 4);
      }
    }
    const n = (sections.length - 1) * 4;
    triangles.push(n, n + 1, n + 2, n, n + 2, n + 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(triangles);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; car.add(mesh);
  }
  box(1.8, 0.3, 3.65, 0, 0.56, 0, trim);
  shell([
    { z: -1.84, bottom: 0.65, top: 1.12, width: 0.88, upper: 0.9 },
    { z: -1.1, bottom: 0.64, top: 1.25, width: 0.98, upper: 0.94 },
    { z: 0.9, bottom: 0.64, top: 1.21, width: 0.98, upper: 0.94 },
    { z: 1.85, bottom: 0.65, top: 1.02, width: 0.85, upper: 0.8 },
  ], paint);
  shell([
    { z: -1.35, bottom: 1.19, top: 1.25, width: 0.83, upper: 0.81 },
    { z: -0.78, bottom: 1.19, top: 1.78, width: 0.83, upper: 0.69 },
    { z: 0.38, bottom: 1.19, top: 1.78, width: 0.83, upper: 0.69 },
    { z: 0.99, bottom: 1.19, top: 1.23, width: 0.83, upper: 0.81 },
  ], glass);
  box(1.43, 0.09, 1.22, 0, 1.8, -0.2, paint);
  for (const x of [-0.27, 0.27]) {
    box(0.13, 0.025, 1.19, x, 1.86, -0.2, white);
    box(0.13, 0.025, 0.77, x, 1.15, 1.38, white);
  }
  for (const x of [-0.63, 0.63]) box(0.1, 0.22, 0.13, x, 1.22, -1.7, trim);
  box(1.98, 0.11, 0.36, 0, 1.36, -1.76, trim);
  box(1.75, 0.15, 0.13, 0, 0.66, -1.83, trim);
  for (const x of [-0.96, 0.96]) for (const z of [-1.18, 1.18]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 12), trim);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(x, 0.46, z);
    wheel.castShadow = true; car.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.29, 10), white);
    hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); car.add(hub);
  }
  const tail = new THREE.MeshStandardMaterial({ color: 0xff3824, emissive: 0x9c1307, emissiveIntensity: 1.4 });
  for (const x of [-0.68, 0.68]) box(0.43, 0.2, 0.06, x, 0.96, -1.85, tail);
  box(0.55, 0.14, 0.07, 0, 0.77, -1.86, white);
  return car;
}
