import * as THREE from 'three';

// Periodic value noise keeps generated textures seamless and asset-free.
function hash(x: number, y: number, period: number) {
  x = ((x % period) + period) % period; y = ((y % period) + period) % period;
  let n = Math.imul(x + 71, 374761393) ^ Math.imul(y + 13, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise(x: number, y: number, period: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let u = x - ix, v = y - iy;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(ix, iy, period), b = hash(ix + 1, iy, period);
  const c = hash(ix, iy + 1, period), d = hash(ix + 1, iy + 1, period);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
export function createSnowTextures(size = 256) {
  const heights = new Float32Array(size * size);
  const color = new Uint8Array(size * size * 4), normal = new Uint8Array(size * size * 4), rough = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    heights[y * size + x] = noise(u * 8, v * 8, 8) * 0.55
      + noise(u * 32, v * 32, 32) * 0.3 + noise(u * 96, v * 96, 96) * 0.15 + hash(x,y,size)*.085;
  }
  const height = (x: number, y: number) => heights[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, h = height(x, y);
    const nx = (height(x - 1, y) - height(x + 1, y)) * 3.8;
    const ny = (height(x, y - 1) - height(x, y + 1)) * 3.8;
    const inv = 1 / Math.hypot(nx, ny, 1);
    const shade = Math.min(255, Math.round(199 + h * 81)), r = Math.min(255, Math.round(173 + h * 131));
    color.set([shade, shade, shade, 255], i);
    normal.set([Math.round((nx * inv * 0.5 + 0.5) * 255), Math.round((ny * inv * 0.5 + 0.5) * 255), Math.round((inv * 0.5 + 0.5) * 255), 255], i);
    rough.set([r, r, r, 255], i);
  }
  function texture(data: Uint8Array) {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipMapLinearFilter;
    tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
    return tex;
  }
  const albedo = texture(color); albedo.colorSpace = THREE.SRGBColorSpace;
  return { albedo, normal: texture(normal), roughness: texture(rough) };
}
