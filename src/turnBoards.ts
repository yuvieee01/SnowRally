import * as T from 'three';
import { center, tangent, TAU } from './track.ts';
import { roadHeight } from './terrain.ts';
import type { Direction } from './course.ts';

export function turnAt(t: number, direction: Direction) {
  const approach = tangent(t - direction*.12), exit = tangent(t + direction*.12);
  return approach.z*exit.x - approach.x*exit.z;
}

// Simulate retroreflective sheeting. Use the actual lamp cone, with softer
// spill near the edge of the beam so the return fades as a driver turns away.
export function reflection(cosine: number, distance: number, angle: number, range: number) {
  return T.MathUtils.smoothstep(cosine,Math.cos(angle*1.9),Math.cos(angle*.85))
    * (1-T.MathUtils.smoothstep(distance,range*.8,range*1.24));
}

function signTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#faf8eb'; ctx.fillRect(0,0,512,256);
  ctx.fillStyle = '#111723'; ctx.fillRect(6,6,500,244);
  ctx.fillStyle = '#ffbc13'; ctx.fillRect(15,15,482,226);
  ctx.fillStyle = '#080d18';
  for (const x of [30,185,340]) {
    ctx.beginPath();
    ctx.moveTo(x,15); ctx.lineTo(x+83,15); ctx.lineTo(x+145,128);
    ctx.lineTo(x+83,241); ctx.lineTo(x,241); ctx.lineTo(x+62,128);
    ctx.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function turnBoards() {
  const group = new T.Group(), map = signTexture();
  const face = new T.PlaneGeometry(2.65,1.32);
  const posts = new T.BoxGeometry(.1,1.6,.1);
  const metal = new T.MeshStandardMaterial({color:0x536477});
  const signs: {panel:T.Mesh<T.PlaneGeometry,T.MeshStandardMaterial>; t:number}[] = [];
  // Measure heading change around each candidate, skipping the straights.
  for (let i=0;i<24;i++) {
    const t = TAU*(i+.5)/24;
    const bend = turnAt(t,1);
    if (Math.abs(bend)<.23) continue;
    const p = center(t), d = tangent(t), side = -Math.sign(bend)*13.4;
    const x = p.x+side*d.z, z = p.z-side*d.x, y = roadHeight(x,z);
    const panel = new T.Mesh(face,new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:0}));
    panel.position.set(x,y+1.96,z);
    const pole = new T.Mesh(posts,metal);
    pole.position.set(x,y+.8,z);
    group.add(panel,pole);
    signs.push({panel,t});
  }
  function orient(direction:Direction) {
    for (const {panel,t} of signs) {
      const approach = center(t-direction*.19);
      panel.lookAt(approach.x,panel.position.y,approach.z);
      panel.scale.x = turnAt(t,direction)>0 ? -1 : 1;
    }
  }
  orient(1);
  const origin = new T.Vector3(), beam = new T.Vector3(), offset = new T.Vector3();
  function illuminate(lights:T.SpotLight[]) {
    for (const {panel} of signs) panel.material.emissiveIntensity = 0;
    for (const light of lights) {
      if (!light.visible || !light.intensity) continue;
      light.getWorldPosition(origin);
      light.target.getWorldPosition(beam).sub(origin).normalize();
      for (const {panel} of signs) {
        offset.subVectors(panel.position,origin);
        const distance = offset.length();
        const amount = reflection(offset.normalize().dot(beam),distance,light.angle,light.distance);
        panel.material.emissiveIntensity = Math.max(panel.material.emissiveIntensity,amount*light.intensity*.065);
      }
    }
  }
  return {group,orient,illuminate};
}
