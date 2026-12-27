import * as THREE from 'three';

// Original high-dynamic-range equirectangular winter sky, in linear radiance.
export function createWinterLighting(renderer: THREE.WebGLRenderer) {
  const width = 512, height = 256;
  const data = new Uint16Array(width * height * 4);
  const horizon = new THREE.Color(0xe5cfc3), zenith = new THREE.Color(0x557fa5), lower = new THREE.Color(0xaec3d1);
  const sunDirection = new THREE.Vector3(-100, 65, 75).normalize();
  const direction = new THREE.Vector3(), color = new THREE.Color();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const phi = ((x + 0.5) / width - 0.5) * Math.PI * 2;
    const latitude = ((y + 0.5) / height - 0.5) * Math.PI;
    direction.set(Math.cos(latitude) * Math.cos(phi), Math.sin(latitude), Math.cos(latitude) * Math.sin(phi));
    if (direction.y >= 0) color.copy(horizon).lerp(zenith, Math.min(1, Math.pow(direction.y * 1.35, 0.7)));
    else color.copy(horizon).lerp(lower, Math.min(1, -direction.y * 4));
    const dot = Math.max(0, direction.dot(sunDirection));
    const glow = Math.pow(dot, 26) * 0.8 + Math.pow(dot, 1700) * 15;
    const cloud = direction.y > 0.04 ? Math.max(0, Math.sin(phi * 9 + Math.sin(latitude * 17)) * Math.sin(latitude * 52 + phi * 3)) * 0.055 : 0;
    const i = (y * width + x) * 4;
    data[i] = THREE.DataUtils.toHalfFloat(color.r + glow + cloud);
    data[i + 1] = THREE.DataUtils.toHalfFloat(color.g + glow * 0.79 + cloud);
    data[i + 2] = THREE.DataUtils.toHalfFloat(color.b + glow * 0.56 + cloud);
    data[i + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const sky = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.colorSpace = THREE.LinearSRGBColorSpace;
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
    const alpha = Math.pow(Math.max(0, 1 - r * r), 3);
    pixels.set([36, 51, 63, Math.round(alpha * 255)], (y * size + x) * 4);
  }
  const tex = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
