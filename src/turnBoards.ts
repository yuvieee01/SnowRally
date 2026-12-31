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

// Local peaks of heading change. Place warnings upstream of each bend.
export function warningSites(direction:Direction) {
  const sites:number[]=[];
  const step=TAU/96;
  for(let i=0;i<96;i++){
    const t=i*step;
    const magnitude=(a:number)=>Math.abs(turnAt(a,direction));
    if(magnitude(t)>.36 && magnitude(t)>magnitude(t-step) && magnitude(t)>=magnitude(t+step))
      sites.push(t-direction*.31);
  }
  return sites;
}

function warningTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  ctx.translate(128,128);
  ctx.rotate(Math.PI/4);
  ctx.fillStyle='#161821';ctx.fillRect(-90,-90,180,180);
  ctx.fillStyle='#ffbf35';ctx.fillRect(-83,-83,166,166);
  ctx.rotate(-Math.PI/4);
  ctx.strokeStyle=ctx.fillStyle='#10151c';ctx.lineWidth=22;
  ctx.beginPath();ctx.moveTo(-29,68);ctx.lineTo(-29,4);
  ctx.quadraticCurveTo(-29,-38,11,-38);ctx.lineTo(36,-38);ctx.stroke();
  ctx.beginPath();ctx.moveTo(15,-75);ctx.lineTo(69,-38);ctx.lineTo(15,0);ctx.fill();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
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
  const warning=warningTexture();
  const square=new T.PlaneGeometry(1.85,1.85);
  const warnings=warningSites(1).map(()=>{
    const panel=new T.Mesh(square,new T.MeshStandardMaterial({
      map:warning,alphaTest:.5,emissiveMap:warning,emissive:0xffffff,emissiveIntensity:0
    }));
    const pole=new T.Mesh(posts,metal);
    group.add(pole,panel);
    const sign={panel,t:0,pole};
    signs.push(sign);
    return sign;
  });
  function orient(direction:Direction) {
    warningSites(direction).forEach((t,i)=>{
      const sign=warnings[i],p=center(t),d=tangent(t);
      sign.t=t;
      const side=-Math.sign(turnAt(t+direction*.31,1))*13.55;
      const x=p.x+d.z*side,z=p.z-d.x*side;
      sign.panel.position.set(x,2.26,z);
      sign.pole.position.set(x,1.04,z);
    });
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
        panel.material.emissiveIntensity = Math.max(panel.material.emissiveIntensity,amount*Math.min(2.8,light.intensity*.065));
      }
    }
  }
  function raceOnly(on:boolean){
    for(const {panel,pole} of warnings) panel.visible=pole.visible=on;
  }
  raceOnly(false);
  return {group,orient,illuminate,raceOnly};
}
