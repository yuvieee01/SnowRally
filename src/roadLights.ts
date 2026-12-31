import * as T from 'three';
import { center, tangent, TAU } from './track.ts';
import { turnAt } from './turnBoards.ts';

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Brushed zinc and stippled glass share a small, deterministic surface texture.
function weather() {
  const n=128, pixels=new Uint8Array(n*n*4);
  let seed=1781;
  const noise=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296;
  for(let i=0;i<n*n;i++){
    const grit=noise();
    pixels.set([123+noise()*10,120+grit*27,254,255],4*i);
  }
  const normal=new T.DataTexture(pixels,n,n);
  const roughness=new T.DataTexture(pixels.slice(),n,n);
  for(let j=1;j<pixels.length;j+=4) roughness.image.data[j]=135+noise()*120;
  for(const map of [normal,roughness]){
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.magFilter=T.LinearFilter;
    map.minFilter=T.LinearMipMapLinearFilter;
    map.generateMipmaps=true;
    map.needsUpdate=true;
  }
  return {normalMap:normal,roughnessMap:roughness};
}

function fixture(){
  const rig=new T.Group(), texture=weather();
  const zinc=new T.MeshStandardMaterial({...texture,color:0x86929b,metalness:.72,roughness:.78});
  const graphite=new T.MeshStandardMaterial({...texture,color:0x354253,metalness:.56,roughness:.8});
  const frost=new T.MeshStandardMaterial({...texture,color:0xdbe8f6,roughness:1});
  const glass=new T.MeshStandardMaterial({...texture,color:0xffefd0,roughness:.7,
    emissive:0xffda9c,emissiveIntensity:3.4,normalScale:new T.Vector2(2,2)});
  const parts=new Map<T.Material,T.BufferGeometry[]>();
  function add(mat:T.Material,geo:T.BufferGeometry,x:number,y:number,z=0){
    geo.translate(x,y,z);
    if(!parts.has(mat)) parts.set(mat,[]);
    parts.get(mat)!.push(geo.index?geo.toNonIndexed():geo);
  }
  const tube=(points:number[][],r:number)=>new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0))),18,r,10);
  const cylinder=(r:number,h:number)=>new T.CylinderGeometry(r,r,h,16);
  add(zinc,new T.CylinderGeometry(.063,.107,5.48,16),0,2.74);
  add(graphite,cylinder(.134,1.42),0,.71);
  for(const y of [1.42,4.62,5.15,5.45]) add(graphite,cylinder(y<2?.143:.089,.077),0,y);
  add(frost,new T.SphereGeometry(.088,12,8).scale(1,.52,1),0,5.5);
  add(zinc,tube([[0,5.15],[.32,5.42],[.83,5.55],[1.53,5.55]],.052),0,0);
  add(graphite,tube([[0,4.62],[.45,5.04],[.92,5.54]],.028),0,0);
  add(zinc,cylinder(.093,.32).rotateZ(Math.PI/2),1.46,5.55);
  add(graphite,new RoundedBoxGeometry(1.12,.22,.56,3,.105),2,5.54);
  add(zinc,new RoundedBoxGeometry(1.14,.052,.565,3,.026),2,5.47);
  add(frost,new RoundedBoxGeometry(1.04,.082,.5,3,.04),1.99,5.64);
  add(glass,new T.SphereGeometry(1,24,12).scale(.48,.135,.238),2.04,5.455);
  for(const x of [1.63,2.35]) for(const z of [-.263,.263])
    add(zinc,cylinder(.025,.056).rotateX(Math.PI/2),x,5.535,z);
  for(const [material,geometries] of parts){
    const mesh=new T.Mesh(mergeGeometries(geometries),material);
    mesh.castShadow=mesh.receiveShadow=material!==glass;
    rig.add(mesh);
  }
  // Depth-tested lens scatter, attached to the glass rather than the sky.
  const size=96,data=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
    const r=Math.hypot(i%size-47.5,Math.floor(i/size)-47.5)/48;
    data.set([255,255,255,Math.round(255*Math.max(0,1-r)**3)],4*i);
  }
  const map=new T.DataTexture(data,size,size);
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  for(const [width,height,opacity] of [[2.7,1.6,.64],[7,5,.13]]){
    const halo=new T.Sprite(new T.SpriteMaterial({map,color:0xffcf92,opacity,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    halo.position.set(2.04,5.31,0);
    halo.scale.set(width,height,1);
    rig.add(halo);
  }
  return rig;
}

// Two light slots per render. Fade contributions well outside the 35 m pool
// before switching sites, keeping the shader light count constant.
export function roadLights(scene:T.Scene) {
  const group=new T.Group(), sites:T.Vector3[]=[];
  const post=new T.MeshStandardMaterial({color:0x37424d});
  const model=fixture();
  for(let quarter=0;quarter<4;quarter++){
    let t=quarter*TAU/4;
    for(let j=1;j<24;j++){
      const candidate=(quarter+j/24)*TAU/4;
      if(Math.abs(turnAt(candidate,1))>Math.abs(turnAt(t,1))) t=candidate;
    }
    const p=center(t),d=tangent(t), side=-Math.sign(turnAt(t,1));
    const pole=model.clone();
    pole.position.set(p.x+side*d.z*13.95,0,p.z-side*d.x*13.95);
    pole.rotation.y=Math.atan2(-side*d.x,-side*d.z);
    group.add(pole);
    sites.push(pole.localToWorld(new T.Vector3(2.04,5.1,0)));
  }
  const lamps=[0,1].map(()=>new T.PointLight(0xffcf95,0,35,1.72));
  group.add(...lamps);
  const reflectors=new T.InstancedMesh(new T.BoxGeometry(.13,.27,.13),
    new T.MeshStandardMaterial({color:0xffebc6,emissive:0xffaf59,emissiveIntensity:.48}),96);
  const stakes=new T.InstancedMesh(new T.BoxGeometry(.14,1.25,.14),post,96);
  const matrix=new T.Matrix4();
  for(let i=0;i<96;i++){
    const t=(Math.floor(i/2)+.25)*TAU/48, p=center(t), d=tangent(t), s=i%2 ? 13.35 : -13.35;
    const x=p.x+d.z*s,z=p.z-d.x*s;
    stakes.setMatrixAt(i,matrix.makeTranslation(x,.625,z));
    reflectors.setMatrixAt(i,matrix.makeTranslation(x,1.39,z));
  }
  group.add(stakes,reflectors);
  group.visible=false;
  scene.add(group);
  function update(camera:T.Vector3){
    let previous: T.Vector3 | undefined;
    for(const lamp of lamps){
      let distance=Infinity,previousCandidate=sites[0];
      for(const site of sites){
        if(site===previous) continue;
        const d=camera.distanceToSquared(site);
        if(d<distance){distance=d;previousCandidate=site;}
      }
      previous=previousCandidate;
      lamp.position.copy(previous);
      lamp.intensity=148*(1-T.MathUtils.smoothstep(Math.sqrt(distance),57,86));
    }
  }
  return {group,update};
}
