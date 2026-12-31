import * as THREE from 'three';
import { plantForest } from './forest.ts';
import { buildLandscape } from './landscape.ts';
import { createFrozenPond } from './iceReflection.ts';
import { daylight, createWinterLighting } from './winterLighting.ts';
export { createVehicle } from './rallyModel.ts';

export function createWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {

  const query = new URLSearchParams(location.search);
  const initial = query.get('light') === 'evening' || (import.meta.env.DEV && (query.has('night') || query.has('grazing')));
  const lighting = createWinterLighting(renderer);
  scene.background = lighting.sky;
  scene.environment = lighting.environment;
  scene.environmentIntensity = 0.55;
  scene.fog = new THREE.FogExp2(0xc8d2d9, .0067);

  const ground = buildLandscape(scene);
  const forest = plantForest(scene, ground);
  const pond = createFrozenPond(scene);
  const hemi = new THREE.HemisphereLight(0xd8eaff, 0x8299a8, 2.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffdfb2, 2.6);
  sun.position.set(-100, 65, 75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -36; sun.shadow.camera.right = 36;
  sun.shadow.camera.top = 36; sun.shadow.camera.bottom = -36;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 350;
  sun.shadow.bias = -.00039;
  sun.shadow.normalBias = .032;
  sun.shadow.radius = 1.5;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);
  const offset = sun.position.clone();
  let evening=false;
  let dusk: ReturnType<typeof createWinterLighting> | undefined;
  // Save the fully resolved daylight state, including the HDR panorama rotation.
  const ready = daylight(scene, renderer, sun).then(ok => {
    if (ok) {
      offset.copy(sun.position);
      sun.color.set(0xffebcd);
      sun.intensity = 9.28;
      hemi.color.set(0xaacaff);
      hemi.groundColor.set(0x889fb9);
      hemi.intensity = 1.21;
      scene.environmentIntensity = .46;
      scene.backgroundIntensity = 1.65;
    }
    const background=scene.background, environment=scene.environment;
    const rotation=scene.backgroundRotation.clone(), dayOffset=offset.clone();
    const daySun=sun.color.clone(),daySky=hemi.color.clone(),dayGround=hemi.groundColor.clone();
    const ambient=hemi.intensity, direct=sun.intensity, sky=scene.backgroundIntensity, env=scene.environmentIntensity;
    apply=(on:boolean)=>{
      if(on) dusk ??= createWinterLighting(renderer,true);
      scene.background=on ? dusk!.sky : background;
      scene.environment=on ? dusk!.environment : environment;
      scene.backgroundRotation.copy(rotation);
      if(on) scene.backgroundRotation.set(0,0,0);
      scene.environmentRotation.copy(scene.backgroundRotation);
      scene.backgroundIntensity=on?.74:sky;
      scene.environmentIntensity=on?.43:env;
      scene.fog=new THREE.FogExp2(on?0x546e90:0xc8d2d9,on?.008:.0067);
      if(on) offset.set(-100,33,75); else offset.copy(dayOffset);
      sun.color.copy(daySun);hemi.color.copy(daySky);hemi.groundColor.copy(dayGround);
      if(on){sun.color.set(0x92baff);hemi.color.set(0xaccaff);hemi.groundColor.set(0x51698a);}
      sun.intensity=on?1.62:direct;
      hemi.intensity=on?.86:ambient;
    };
    if(evening) apply(true);
    return ok;
  });
  if (import.meta.env.DEV && query.has('grazing')) offset.y = 15;
  const right = new THREE.Vector3(), up = new THREE.Vector3();
  function focus(x: number, z: number) {
    const target = sun.target.position.set(x, 0, z);
    right.crossVectors(sun.up, offset).normalize();
    up.crossVectors(offset, right).normalize();
    const texel = 72 / sun.shadow.mapSize.x;
    for (const axis of [right, up]) {
      const projection = target.dot(axis);
      target.addScaledVector(axis, Math.round(projection / texel) * texel - projection);
    }
    sun.position.copy(target).add(offset);
  }
  let apply=(on:boolean)=>{};
  function setEvening(on:boolean) {
    if(evening===on) return;
    evening=on;
    apply(on);
  }
  setEvening(initial);
  return { get evening(){return evening;}, initial, setEvening, sun, pond, forest, ready, focus, offset };
}
