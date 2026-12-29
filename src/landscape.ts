import * as T from 'three';
import { CONFIG } from './config.ts';
import { center, tangent, nearest, surfaceAt, TAU } from './track.ts';
import { roadHeight } from './terrain.ts';
import { createSnowTextures } from './snowMaterials.ts';
import { hillside, seeded } from './forest.ts';
import { addSnowScattering } from './iceReflection.ts';

// The second UV set is measured across and along the racing line. Break up
// historical grooves with world-space snow noise so they wear unevenly.
function runningSurface(snow: ReturnType<typeof createSnowTextures>, scattering: boolean) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true, map: snow.albedo, normalMap: snow.normal, normalScale: new T.Vector2(.38, .38),
    roughnessMap: snow.roughness, roughness: .96
  });
  if (scattering) addSnowScattering(material);
  const wrap = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'rutted-' + scattering;
  material.onBeforeCompile = (shader, renderer) => {
    wrap.call(material, shader, renderer);
    shader.vertexShader = 'attribute vec3 route; varying vec3 lane;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlane=route;');
    shader.fragmentShader = `
      varying vec3 lane;
      float groove(float d, float width){
        float r=abs(abs(d)-.96);
        return 1.-smoothstep(.03,width,r);
      }
    `+ shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float frost=texture2D(map,vMapUv*.19).r-.82;
      float grit=texture2D(map,vMapUv*vec2(4.1,3.9)).r-.82;
      float roughIce=texture2D(map,vec2(lane.x*.29,lane.y*(11./628.31853))).r-.82;
      float y=lane.y, x=lane.x+frost*.67+grit*.22;
      float line=x-.67*sin(y*.08)-.48*sin(y*.19);
      float rut=.36*groove(line,.54)+.22*groove(line+.25*sin(.34*y),.21)
        +.23*groove(x+1.24*sin(y*.12)+1.7,.36)+.17*groove(x-1.89+.65*cos(y*.2),.51)
        +.09*groove(x-4.4,.35)+.08*groove(x+4.2,.42);
      float worn=1.-smoothstep(2.8,6.7,abs(x+sin(.14*y)*.53)+3.*frost);
      float compact=smoothstep(5.9,6.45,abs(x))*(1.-smoothstep(7.55,8.2,abs(x)));
      float ice=lane.z;
      float polish=clamp(rut+.14*compact+worn*(.32-roughIce*.84-frost*.65),0.,.83);
      diffuseColor.rgb *= (1.+grit*.81+frost*.54)*mix(vec3(1.),vec3(.16,.166,.19),polish);
      diffuseColor.rgb *= mix(vec3(1.),vec3(.48,.66,.74),ice);
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(max(.24,roughnessFactor-polish*.79),.21+grit*.12,ice);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal = normalize(mix(normal,nonPerturbedNormal,.76*ice+.13*polish));
    `);
  };
  return material;
}

export function buildLandscape(scene: T.Scene) {
  const random = seeded(32), maps = createSnowTextures(512);
  const scattering = !(import.meta.env.DEV && new URLSearchParams(location.search).has('no-scattering'));
  const ground = new T.MeshStandardMaterial({
    vertexColors: true, color: 0xf6f9ff, roughness: .96, map: maps.albedo,
    roughnessMap: maps.roughness, normalMap: maps.normal, normalScale: new T.Vector2(.65, .65)
  });
  if (scattering) addSnowScattering(ground);
  // Sink the terrain beneath the ribbon. Shore and ice stay at their original height.
  const grid = new T.PlaneGeometry(714, 618, 238, 206).rotateX(-Math.PI / 2);
  const { position, uv } = grid.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i), d = nearest(x, z).distance;
    position.setY(i, hillside(x, z, d) - .23 * (1 - T.MathUtils.smoothstep(d, 13, 16)));
    uv.setXY(i, x / 6, z / 6);
  }
  grid.computeVertexNormals();
  const hills = new T.Mesh(grid, ground);
  hills.receiveShadow = true;
  scene.add(hills);
  const road = runningSurface(maps, scattering);
  const offsets = [-16.6, -15.7, -15, -14.6, -14.1, -13.74, -13.42, -13.2, -13, -11, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0];
  offsets.push(...offsets.slice(0, -1).reverse().map(x => -x));
  const segments = 1024, stride = offsets.length;
  // Chunking bounds both the main pass and the local shadow pass.
  for (let chunk = 0; chunk < 16; chunk++) {
    const pos: number[] = [], uvs: number[] = [], colors: number[] = [], route: number[] = [], indices: number[] = [];
    for (let i = 0; i <= 64; i++) {
      const t = (chunk * 64 + i) / segments * TAU, p = center(t), dir = tangent(t);
      const ice = surfaceAt(t) === 'ice' ? 1 : 0;
      for (let j = 0; j < stride; j++) {
        const offset = offsets[j], d = Math.abs(offset), edge = d - CONFIG.boundary;
        const x = p.x + dir.z * offset, z = p.z - dir.x * offset;
        let h = roadHeight(x, z, d), value = 1;
        if (edge > 0) {
          const swell = 1 + .31 * Math.sin(x * .61 + z * .25) + .23 * Math.sin(z * .81 - x * .35) + .12 * Math.sin(z * 2 + x * 1.7);
          const profile = T.MathUtils.smoothstep(edge, 0, 1.12 + .25 * Math.sin(x + z)) * (1 - T.MathUtils.smoothstep(edge, 1.25, 3.72));
          h += profile * (swell + .12 * Math.sin(x * 11 + z * 37)) - .19 * T.MathUtils.smoothstep(edge, 2.4, 3.6);
          value = .83 + random() * .15;
        }
        if (d > 8) value *= .98 + .07 * Math.sin(x * .7 + z * .29);
        pos.push(x, h, z);
        uvs.push(x / 4.7, z / 4.7);
        colors.push(value, value, value);
        route.push(offset, t * 100, ice * (1 - T.MathUtils.smoothstep(d, 8, 9.4)));
        if (i < 64 && j < stride - 1) {
          const n = i * stride + j;
          indices.push(n, n + stride, n + 1, n + 1, n + stride, n + stride + 1);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setAttribute('route', new T.Float32BufferAttribute(route, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const ribbon = new T.Mesh(geo, road);
    ribbon.castShadow = ribbon.receiveShadow = true;
    scene.add(ribbon);
  }
  const stones = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: .94 }), 860);
  const dummy = new T.Object3D();
  for (let i = 0; i < stones.count; i++) {
    const t = random() * TAU, p = center(t), dir = tangent(t);
    const d = 16.3 + random() ** 2 * 8, o = random() > .5 ? d : -d;
    const x = p.x + dir.z * o, z = p.z - dir.x * o, r = .08 + random() ** 3 * .86;
    dummy.position.set(x, hillside(x, z, d) - .19 * r, z);
    dummy.scale.set(r * 1.4, r * .69, r);
    dummy.rotation.set(random() * .47, random() * TAU, random() * .31);
    dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix);
    stones.setColorAt(i, new T.Color(random() < .2 ? 0x554f49 : 0xe2e8ef));
  }
  stones.receiveShadow = true; scene.add(stones);
  return grid;
}
