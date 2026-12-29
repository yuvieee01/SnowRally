import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nearest, TAU } from './track.ts';
import type { Quality } from './cinematicRenderer.ts';

export function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function hillside(x: number, z: number, d: number) {
  const shore = T.MathUtils.smoothstep(Math.hypot(x / 42, z / 32), 1, 1.5);
  const relief = 2.9 + 1.75 * Math.sin(x * .111 + z * .026) + 1.32 * Math.sin(z * .106 - x * .065)
    + .48 * Math.sin(.359 * x + .27 * z) + .23 * Math.cos(.54 * z - .615 * x);
  return shore * T.MathUtils.smoothstep(d, 16, 33) * relief;
}

// Four tall crowns, birch, sapling, brush and grass share one cutout atlas.
// Paint individual drooping shoots, with broken snow caps toward the light.
function winterAtlas() {
  const random = seeded(128);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const c = canvas.getContext('2d')!;
  c.lineCap = 'round';
  function line(x: number, y: number, u: number, v: number, width: number, color: string) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.lineWidth = width; c.strokeStyle = color; c.stroke();
  }
  function twig(x: number, y: number, length: number, a: number, depth: number) {
    const u = x + length * Math.sin(a), v = y - length * Math.cos(a);
    line(x, y, u, v, 1.35 ** depth, '#463d38');
    if (depth > 1) line(x - 1, y - 1, u - 1, v - 1, 1.24 ** depth, '#dce2eb');
    if (depth > 0) for (const side of [-1, 1]) twig(u, v, length * (.56 + random() * .245), a * .83 + side * random() * .75, depth - 1);
  }
  for (let k = 0; k < 8; k++) {
    c.save(); c.translate(k % 4 * 512, Math.floor(k / 4) * 1024); c.beginPath(); c.rect(3, 3, 506, 1018); c.clip();
    if (k === 4 || k === 6) {
      for (let j = 0; j < (k === 4 ? 4 : 25); j++) twig(256, 1024, k === 4 ? 238 : 109 + random() * 76, (random() - .5) * (k === 4 ? .34 : 1.85), k === 4 ? 8 : 5);
    } else if (k === 7) {
      for (let j = 0; j < 185; j++) {
        const x = 120 + random() * 270, a = 90 + random() * 740;
        line(x, 1024, x + 260 * (random() - .5), 1024 - a, 2 + random() * 3, random() > .5 ? '#9b7952' : '#52422a');
      }
    } else {
      const end = [814, 484, 695, 386, 0, 874][k], weight = [.58, .27, .77, .17, 0, .84][k];
      line(256, 1024, 256, 18, 7, '#392f28');
      for (let row = end; row > 15; row -= 17 + random() * 16) {
        const size = Math.pow(row / end, .61) * (156 + random() * 50) * (k === 3 ? .87 : 1);
        for (const side of [-1, 1]) {
          const length = side * size * (.37 + .63 * random()), fall = length * side * (.02 + random() * .29) - 12;
          const y = row + random() * 24, tip = y + fall;
          line(256, y, 256 + length, tip, 3, '#382e26');
          const base = ['#1b271e', '#29372c', '#374736', '#45513f'][Math.floor(random() * 4)];
          for (let j = 0; j < 21; j++) {
            const t = random(), x = 256 + t * length, b = y + t * fall + Math.sin(t * Math.PI) * 7;
            const snow = random() < weight, droop = (.16 + random()) * size * .156, dx = side * (random() - .23) * 39;
            line(x, b, x + dx, b + droop, 4, base);
            for (let n = 0; n < 13; n++) {
              const f = n / 13, px = x + dx * f, py = b + droop * f;
              line(px, py, px + random() * 21 - 10, py + random() * 17, 1.3 + random() * 2, n % 3 ? base : '#53604c');
            }
            if (snow) {
              line(x - 2, b - 3, x + dx * .76, b + droop * .68, 4 + random() * 9, '#a1acb6');
              line(x, b - 6, x + dx * .7, b + droop * .57, 3 + random() * 6, random() < .5 ? '#e9eef3' : '#cad6df');
            }
          }
        }
      }
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function crown(planes: number) {
  const pieces: T.BufferGeometry[] = [];
  for (let i = 0; i < planes; i++) {
    const card = new T.PlaneGeometry(.53, 1, 2, planes === 2 ? 1 : 3).translate(0, .5, 0);
    const pos = card.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const y = pos.getY(j);
      pos.setY(j, y * (1 - .027 * i));
      pos.setZ(j, .036 * Math.sin(y * 5 + i) * Math.abs(pos.getX(j)) * 4);
    }
    card.computeVertexNormals();
    pieces.push(card.rotateY(Math.PI * i / planes));
  }
  return mergeGeometries(pieces);
}

// Atlas offsets are per instance. The same coordinates must be used for depth
// rendering or the road shadows no longer match the visible branches.
function tileMaterial<M extends T.MeshLambertMaterial | T.MeshDepthMaterial>(m: M) {
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec2 tile;\n' + shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvMapUv = (tile + vMapUv) * vec2(.25,.5);');
  };
  return m;
}

export function plantForest(scene: T.Scene, terrain: T.PlaneGeometry) {
  const random = seeded(9861);
  const map = winterAtlas();
  const leaves = tileMaterial(new T.MeshLambertMaterial({ map, alphaTest: .38, side: T.DoubleSide }));
  leaves.shadowSide = T.DoubleSide;
  const depth = tileMaterial(new T.MeshDepthMaterial({ map, alphaTest: .38, depthPacking: T.RGBADepthPacking, side: T.DoubleSide }));
  const bark = new T.MeshLambertMaterial({ color: 0x58463b, vertexColors: true });
  const trunk = new T.CylinderGeometry(.042, .218, 1, 7, 3).translate(0, .5, 0);
  const barkColors = [];
  for (let i = 0; i < trunk.attributes.position.count; i++) {
    const f = .21 + random() * .86;
    barkColors.push(f, f, f);
  }
  trunk.setAttribute('color', new T.Float32BufferAttribute(barkColors, 3));
  type Plant = { x: number; y: number; z: number; h: number; angle: number; kind: number; width: number };
  const groups = new Map<string, Plant[]>();
  for (let i = 0; i < 21800; i++) {
    const x = (random() - .5) * 640, z = (random() - .5) * 552;
    const d = nearest(x, z).distance;
    if (d < 16.6 || Math.hypot(x / 43, z / 33) < 1) continue;
    const cluster = Math.sin(x * .125 + z * .04) * Math.cos(z * .18);
    if (random() > .71 + .45 * cluster) continue;
    const kind = random() < .085 ? 4 : Math.floor(random() * 4);
    const h = 6 + random() * 17 + cluster * 4;
    const cell = Math.floor(x / 54) + ',' + Math.floor(z / 54);
    if (!groups.has(cell)) groups.set(cell, []);
    const plants = groups.get(cell)!;
    if (plants.some(p => p.kind < 5 && (p.x - x) ** 2 + (p.z - z) ** 2 < 6)) continue;
    plants.push({ x, y: hillside(x, z, d) - .46, z, h, angle: random() * TAU, kind, width: .68 + random() * .39 });
    if (d < 58) for (let j = 0; j < 5; j++) {
      const bx = x + (random() - .5) * 8, bz = z + (random() - .5) * 8;
      const dist = nearest(bx, bz).distance;
      if (dist < 16) continue;
      const type = j === 0 ? 5 : j < 3 ? 6 : 7;
      plants.push({ x: bx, y: hillside(bx, bz, dist) - .16, z: bz, h: (type === 5 ? 5 : type === 6 ? 1.85 : .63) * (.32 + random()), angle: random() * TAU, kind: type, width: type === 5 ? 1.35 : 2.9 });
    }
  }
  const dummy = new T.Object3D(), center = new T.Vector3();
  const near = crown(3), far = crown(2);
  const cells = Array.from(groups.values()).map(plants => {
    const trees = plants.filter(p => p.kind < 5), brush = plants.filter(p => p.kind >= 5);
    function batch(list: Plant[], base: T.BufferGeometry, wood = false) {
      const geo = wood ? base : base.clone();
      const mesh = new T.InstancedMesh(geo, wood ? bark : leaves, list.length);
      if (!wood) {
        geo.setAttribute('tile', new T.InstancedBufferAttribute(new Float32Array(list.flatMap(p => [p.kind % 4, 1 - Math.floor(p.kind / 4)])), 2));
        mesh.customDepthMaterial = depth;
      }
      list.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.y = p.angle;
        if (wood) dummy.scale.set(p.h / 17, p.h * .9, p.h / 17);
        else dummy.scale.set(p.width * p.h, p.h, p.width * p.h);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.computeBoundingSphere();
      mesh.receiveShadow = wood;
      scene.add(mesh);
      return mesh;
    }
    return {
      trees: batch(trees, near), distant: batch(trees, far), trunks: batch(trees, trunk, true),
      under: brush.length ? batch(brush, far) : undefined
    };
  });
  // Contact occlusion is baked into terrain vertex colours, so no floating
  // decals or additional translucent draws are needed on the slopes.
  const position = terrain.attributes.position;
  const occlusion = new Float32Array(position.count * 3).fill(1);
  const cols = terrain.parameters.widthSegments + 1;
  const size = terrain.parameters.width / terrain.parameters.widthSegments;
  for (const plants of groups.values()) for (const p of plants) {
    if (p.kind >= 5) continue;
    const col = Math.round((p.x + terrain.parameters.width / 2) / size);
    const row = Math.round((p.z + terrain.parameters.height / 2) / size);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const id = (row + a) * cols + col + b;
      const dist = Math.hypot(position.getX(id) - p.x, position.getZ(id) - p.z);
      const f = .44 + .56 * T.MathUtils.smoothstep(dist, 0, 3);
      for (let ch = 0; ch < 3; ch++) occlusion[id * 3 + ch] *= f;
    }
  }
  terrain.setAttribute('color', new T.BufferAttribute(occlusion, 3));
  return (x: number, z: number, q: Quality) => {
    center.set(x, 6, z);
    for (const { trees, distant, trunks, under } of cells) {
      const d = trees.boundingSphere!.distanceToPoint(center);
      trees.visible = d < (q === 'low' ? 19 : q === 'high' ? 80 : 49);
      distant.visible = !trees.visible && d < (q === 'low' ? 145 : 216);
      trunks.visible = d < 107;
      trees.castShadow = trunks.castShadow = d < 89;
      distant.castShadow = d < 89;
      if (under) { under.visible = d < (q === 'low' ? 8 : q === 'high' ? 57 : 32); under.castShadow = q === 'high' && d < 46; }
    }
  };
}
