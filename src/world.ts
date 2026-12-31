import * as THREE from 'three';
import { plantForest } from './forest.ts';
import { buildLandscape } from './landscape.ts';
import { createFrozenPond } from './iceReflection.ts';
import { daylight, createWinterLighting } from './winterLighting.ts';
export { createVehicle } from './rallyModel.ts';

export function createWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {

  const query = new URLSearchParams(location.search);
  const evening = query.get('light') === 'evening' || (import.meta.env.DEV && (query.has('night') || query.has('grazing')));
  const lighting = createWinterLighting(renderer);
  scene.background = lighting.sky;
  scene.environment = lighting.environment;
  scene.environmentIntensity = 0.55;
  scene.fog = new THREE.FogExp2(0xc8d2d9, evening ? .0029 : .0067);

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
  const ready = evening ? Promise.resolve(false) : daylight(scene, renderer, sun).then(ok => {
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
  return { evening, sun, pond, forest, ready, focus, offset };
}
