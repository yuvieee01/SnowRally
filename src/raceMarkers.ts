import * as T from 'three';
import { gateCount, gateWidth, type Direction } from './course.ts';
import { center, tangent, TAU } from './track.ts';
import { roadHeight } from './terrain.ts';

// One translucent curtain, moved to each driver's next gate before drawing their view.
function curtain() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const fill = ctx.createLinearGradient(0,0,0,128);
  for (const [at,alpha] of [[0,.84],[.035,.72],[.16,.3],[.5,.14],[.8,.2],[1,.67]]) {
    fill.addColorStop(at, 'rgba(0,194,255,'+alpha+')');
  }
  ctx.fillStyle = fill;
  ctx.fillRect(0,0,1024,128);
  ctx.shadowBlur = 22;
  ctx.shadowColor = '#28eeff';
  ctx.strokeStyle = '#9bffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(2,2,1020,124);
  ctx.fillStyle = '#c4ffff';
  for (const x of [28,65,959,996]) {
    ctx.beginPath();
    const dx = x < 512 ? 18 : -18;
    ctx.moveTo(x,31); ctx.lineTo(x+dx,64); ctx.lineTo(x,97);
    ctx.lineTo(x+dx*.55,97); ctx.lineTo(x+dx*1.55,64); ctx.lineTo(x+dx*.55,31);
    ctx.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  material.forceSinglePass = true;
  const plane = new T.Mesh(new T.PlaneGeometry(gateWidth*2,3.6),material);
  plane.visible = false;
  return plane;
}

export function raceMarkers() {
  const group = new T.Group(), gate = curtain();
  const columns = 40, rows = 4, tile = 2*gateWidth/columns;
  const mesh = new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.86}),
    gateCount*4 + rows*columns);
  const transform = new T.Object3D();
  let n = 0;
  function box(x:number,z:number,y:number,w:number,h:number,d:number,color:number) {
    transform.position.set(x,roadHeight(x,z)+y,z);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    mesh.setMatrixAt(n,transform.matrix);
    mesh.setColorAt(n++,new T.Color(color));
  }
  for (let i=0;i<gateCount;i++) {
    const t = TAU*i/gateCount, p = center(t), dir = tangent(t);
    for (const side of [-gateWidth,gateWidth]) {
      const x = p.x + side*dir.z, z = p.z - side*dir.x;
      box(x,z,.64,.085,1.4,.085,0x233144);
      box(x,z,1.28,.13,.46,.13,i ? 0x12ddff : 0xffffff);
    }
  }
  const start = center(0);
  for (let i=0;i<columns;i++) for (let j=0;j<rows;j++) {
    box(start.x+(i-(columns-1)/2)*tile,start.z+(j-(rows-1)/2)*tile,.014,tile,.022,tile,
      (i+j)%2 ? 0xffffff : 0x070b10);
  }
  mesh.receiveShadow = true;
  group.add(mesh,gate);
  group.visible = false;
  function showGate(next:number | null, direction:Direction, distanceFrom:T.Vector3) {
    if (next === null) { gate.visible = false; return; }
    const t = TAU*next/gateCount*direction, p = center(t), d = tangent(t);
    gate.position.set(p.x,1.68,p.z);
    gate.rotation.y = Math.atan2(d.x,d.z);
    const distance = gate.position.distanceTo(distanceFrom);
    gate.visible = distance > 2 && distance < 105;
    gate.material.opacity = T.MathUtils.smoothstep(distance,2,10);
  }
  return {group,showGate};
}
