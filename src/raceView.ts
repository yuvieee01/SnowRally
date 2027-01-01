import * as T from 'three';
import { center, nearest, SAMPLES, TAU } from './track.ts';
import type { Car } from './physics.ts';
import type { Direction } from './course.ts';

const colors=['#ff9747','#58edff'];
export const introLength=4.4;
const ease=T.MathUtils.smootherstep;

// The original chase pose is the end of the introduction and the start
// of the tracking shot. Both shots stay on the open ribbon around the car.
const eye=new T.Vector3(), aim=new T.Vector3(), bank=new T.Vector3();
export const menuPose={back:6.15,side:4.85,height:1.86,aimSide:1.54,aimHeight:1.04};
export const menuFov=(aspect:number)=>T.MathUtils.clamp(59/aspect,39,78);

// Start at the garage framing relative to the drawn grid direction.
// Sweep low around the rear before easing back to the live chase pose.
export function soloOpening(camera:T.Camera,target:T.Vector3,car:Car,y:number,remaining:number){
  const t=1-remaining/introLength;
  const m=menuPose;
  const across=ease(t,0,.73);
  const settle=ease(t,.64,1);
  const arc=car.yaw+Math.atan2(m.side,-m.back)+1.98*across;
  const radius=T.MathUtils.lerp(Math.hypot(m.back,m.side),5.85,across);
  eye.set(car.x+radius*Math.sin(arc),y+m.height-.67*across,car.z+radius*Math.cos(arc));
  const offset=m.aimSide*(1-ease(t,0,.4));
  aim.set(car.x+offset*Math.cos(car.yaw),y+m.aimHeight-.22*across,car.z-offset*Math.sin(car.yaw));
  camera.position.lerp(eye,1-settle);
  target.lerp(aim,1-settle);
  return 1-settle;
}

export function shot(camera:T.Camera,target:T.Vector3,car:Car,y:number,i:number,intro:number,elapsed:number){
  const opening=intro>0;
  const t=opening ? introLength-intro : elapsed;
  const side=i===0?1:-1;
  // Independent, continuous phases. Radius increases near end-on shots.
  const phase=t*(i===0 ? .31 : .267);
  const sweep=Math.cos(phase)*.93+Math.cos(phase*.37)*.21;
  const lift=.5-.5*Math.cos(t*(i===0?.215:.25));
  const wide=lift*lift;
  const orbit=opening ? .36+2.05*ease(t,0,3.85) : 1.59+sweep;
  const angle=car.yaw+side*orbit;
  const weight=opening?1-ease(t,3,introLength):ease(t,0,2.4);
  const radius=opening?8.1-2.7*ease(t,0,2.2):5.45+1.35*Math.abs(sweep)+3.7*wide;
  const height=opening?1.19+1.37*ease(t,.3,3):1.17+5.4*wide+.29*Math.cos(.83*t);
  eye.set(car.x+radius*Math.sin(angle),y+height,car.z+radius*Math.cos(angle));
  const road=nearest(eye.x,eye.z);
  if(road.distance>11){
    // Raise the camera to clear a bank on an extreme shoulder finish.
    eye.y+=Math.min(6,(road.distance-11)*1.2);
    eye.lerp(bank.set(road.x,eye.y,road.z),1-11/road.distance);
  }
  aim.set(car.x,y+.84+(opening?0:.46*wide),car.z);
  if(opening && t<1.65){
    // Start outside each lane looking across both grid slots. Ease towards
    // that driver's front quarter without crossing the other car.
    const wide=1-ease(t,.12,1.65);
    const c=Math.cos(car.yaw), s=Math.sin(car.yaw);
    eye.lerp(bank.set(4.6*side*c+150+4*s,2.25,4*c-4.6*side*s),wide);
    aim.lerp(bank.set(150-6*s,1,-6*c),wide);
  }
  camera.position.lerp(eye,weight);
  target.lerp(aim,weight);
  return weight;
}

const circuit=new Path2D();
for(let j=0;j<SAMPLES;j++){
  const p=center(j*TAU/SAMPLES);
  circuit.lineTo(p.x,p.z);
}
circuit.closePath();

export function locator(canvas:HTMLCanvasElement,i:number){
  const ctx=canvas.getContext('2d')!;
  let heading=0, last:Car|undefined;
  return (car:Car,sign:Direction,dt:number,other?:Car,recovered=false)=>{
    const road=nearest(car.x,car.z);
    const along=Math.atan2(sign*road.direction.x,sign*road.direction.z);
    const travel=Math.atan2(car.vx,car.vz);
    const diff=Math.atan2(Math.sin(travel-along),Math.cos(travel-along));
    const desired=along+T.MathUtils.clamp(diff,-.8,.8)*.42*T.MathUtils.smoothstep(Math.hypot(car.vx,car.vz),2,9);
    if(last!==car || recovered) heading=desired;
    else heading+=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading))*(1-Math.exp(-6*dt));
    last=car;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,320,240);
    const c=Math.cos(heading),s=Math.sin(heading), k=2;
    // Local +X is the driver's left in the game's +Z convention.
    ctx.setTransform(-k*c,-k*s,k*s,-k*c,160,172);
    ctx.translate(-car.x,-car.z);
    ctx.lineJoin='round';
    ctx.strokeStyle='#091622'; ctx.lineWidth=11; ctx.stroke(circuit);
    ctx.strokeStyle='#ecf3fa'; ctx.lineWidth=6; ctx.stroke(circuit);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.strokeStyle='#071320';ctx.lineWidth=4;
    if(other){
      const dx=other.x-car.x,dz=other.z-car.z;
      let x=k*(-dx*c+dz*s),y=-k*(dx*s+dz*c);
      const scale=Math.max(1,Math.abs(x)/145,y/53,-y/157);
      x/=scale;y/=scale;
      const ring=Math.hypot(x,y)<19;
      ctx.beginPath();ctx.arc(160+x,172+y,ring?19:12,0,TAU);
      ctx.fillStyle=colors[1-i];ctx.fill();ctx.strokeStyle='#071320';ctx.lineWidth=4;ctx.stroke();
    }
    ctx.beginPath();ctx.moveTo(160,155);ctx.lineTo(174,186);ctx.lineTo(160,181);ctx.lineTo(146,186);ctx.closePath();
    ctx.fillStyle=colors[i];ctx.fill();ctx.stroke();
  };
}

// A world-space sprite uses the actual scene depth buffer, including branches,
// terrain and the viewer's own car. No CPU forest raycasts.
export function rivalLabel(scene:T.Scene,i:number){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=96;
  const ctx=canvas.getContext('2d')!;
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const material=new T.SpriteMaterial({map,depthTest:true,depthWrite:false,transparent:true,toneMapped:false});
  const sprite=new T.Sprite(material);
  sprite.visible=false;
  scene.add(sprite);
  const projected=new T.Vector3();
  let last='';
  function update(camera:T.PerspectiveCamera,other:Car,name:string,dt:number,show:boolean){
    if(!show){sprite.visible=false;if(dt)material.opacity=0;return;}
    if(name!==last){
      last=name;
      ctx.fillStyle='#091320ee';ctx.fillRect(0,0,512,96);
      ctx.fillStyle=colors[1-i];ctx.fillRect(0,0,12,96);
      ctx.font='italic 900 56px system-ui';ctx.textAlign='center';ctx.fillText(name,256,67,458);
      map.needsUpdate=true;
    }
    sprite.position.set(other.x,2.65,other.z);
    camera.updateMatrixWorld();
    projected.copy(sprite.position).project(camera);
    const distance=sprite.position.distanceTo(camera.position);
    const visible=Math.abs(projected.x)<.9 && Math.abs(projected.y)<.85 && projected.z<1 && projected.z>0;
    const opacity=visible?1-T.MathUtils.smoothstep(distance,30,48):0;
    material.opacity+=(opacity-material.opacity)*(1-Math.exp(-12*dt));
    sprite.visible=visible && material.opacity>.01;
    const width=distance*.139;
    sprite.scale.set(width,width*96/512,1);
  }
  return {update, hide(){sprite.visible=false;}};
}
