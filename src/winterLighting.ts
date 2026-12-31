import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

// Original high-dynamic-range equirectangular winter sky, in linear radiance.
export function createWinterLighting(renderer: THREE.WebGLRenderer, dusk=false) {
  const width = 512, height = 256;
  const data = new Uint16Array(width * height * 4);
  const horizon = new THREE.Color(0xe5cfc3), zenith = new THREE.Color(0x557fa5), lower = new THREE.Color(0xaec3d1);
  if(dusk){ horizon.set(0x718dbb); zenith.set(0x12254b); lower.set(0x6780ad); }
  const sunDirection = new THREE.Vector3(-100, 65, 75).normalize();
  if(dusk) sunDirection.set(-100,3,75).normalize();
  const direction = new THREE.Vector3(), color = new THREE.Color();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const phi = ((x + 0.5) / width - 0.5) * Math.PI * 2;
    const latitude = ((y + 0.5) / height - 0.5) * Math.PI;
    direction.set(Math.cos(latitude) * Math.cos(phi), Math.sin(latitude), Math.cos(latitude) * Math.sin(phi));
    if (direction.y >= 0) color.copy(horizon).lerp(zenith, Math.min(1, Math.pow(direction.y * 1.35, 0.7)));
    else color.copy(horizon).lerp(lower, Math.min(1, -direction.y * 4));
    const dot = Math.max(0, direction.dot(sunDirection));
    const glow = dusk ? .25 * Math.exp(-Math.abs(direction.y)*12) * (.3+.7*dot) : Math.pow(dot, 26) * 0.8 + Math.pow(dot, 1700) * 15;
    const cloud = direction.y > 0.04 ? Math.max(0, Math.sin(phi * 9 + Math.sin(latitude * 17)) * Math.sin(latitude * 52 + phi * 3)) * (dusk?.022:.055) : 0;
    const i = (y * width + x) * 4;
    data[i] = THREE.DataUtils.toHalfFloat(color.r + glow + cloud);
    data[i + 1] = THREE.DataUtils.toHalfFloat(color.g + glow * (dusk?.45:.79) + cloud);
    data[i + 2] = THREE.DataUtils.toHalfFloat(color.b + glow * (dusk?.14:.56) + cloud);
    data[i + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const sky = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.colorSpace = THREE.LinearSRGBColorSpace;
  if(dusk){
    sky.magFilter=THREE.LinearFilter;
    sky.minFilter=THREE.LinearFilter;
    sky.wrapS=THREE.RepeatWrapping;
  }
  sky.needsUpdate = true;
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromEquirectangular(sky);
  generator.dispose();
  return { sky, environment: environment.texture, sunDirection };
}

export function contactOcclusionTexture() {
  const size = 64, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1);
    const alpha = 1 - THREE.MathUtils.smoothstep(r, .41, .98);
    pixels.set([36, 51, 63, Math.round(alpha * 255)], (y * size + x) * 4);
  }
  const tex = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Brightest pixel of the 1024 x 512 Passendorf Snow probe in RGBE file order.
// Align both environment lookups and the shadow caster to this solar bearing.
export function daylight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, sun: THREE.DirectionalLight) {
  const phi = ((614.5 / 1024) - .5) * Math.PI * 2;
  const elevation = (.5 - 205.5 / 512) * Math.PI;
  const bearing = Math.PI / 2 + .47;
  const pitch = .154;
  const direction = new THREE.Vector3(Math.cos(bearing), Math.tan(elevation), Math.sin(bearing)).normalize()
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), pitch);
  const ready = new HDRLoader().loadAsync('/assets/hdri/passendorf_snow_1k.hdr').then(sky => {
    sky.mapping = THREE.EquirectangularReflectionMapping;
    // Keep the solar disc in the sky, but don't count it twice in diffuse lighting.
    const probe = sky.clone();
    const pixels = (sky.image.data as Uint16Array).slice();
    const cap = THREE.DataUtils.toHalfFloat(5);
    for (let i = 0; i < pixels.length; i++) pixels[i] = Math.min(pixels[i], cap);
    probe.source = new THREE.Source({ ...sky.image, data: pixels });
    probe.needsUpdate = true;
    const generator = new THREE.PMREMGenerator(renderer);
    const environment = generator.fromEquirectangular(probe);
    generator.dispose();
    probe.dispose();
    if (scene.background instanceof THREE.Texture) scene.background.dispose();
    scene.environment?.dispose();
    scene.background = sky;
    scene.environment = environment.texture;
    scene.backgroundRotation.set(pitch, phi - bearing, 0, 'YXZ');
    scene.environmentRotation.copy(scene.backgroundRotation);
    sun.position.copy(direction).multiplyScalar(150);
    return true;
  }).catch(() => false);
  return ready;
}
