import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WHEEL_RADIUS, type VehicleRig, type WheelRig } from './vehicleAnimation.ts';

import { liveries } from './grid.ts';

type Point = [number, number, number];
type Finish = T.MeshStandardMaterial;
type Model = { body: T.Group; wheel: T.Group; lamp: Finish; brake: Finish };

// Group clones share geometry and paint. Only the brake material changes per car.
export function secondVehicle(source: VehicleRig) {
  const body = source.suspension.children[0].clone() as T.Group;
  const brake = source.brake.clone();
  body.traverse(child => {
    if (child instanceof T.Mesh && child.material === source.brake) child.material = brake;
  });
  const wheel = source.wheels.find(w => w.x > 0)!.roller.children[0] as T.Group;
  return adaptModel({ body, wheel, brake, lamp: source.lamp });
}

// The art is in metres, facing +Z. Separate suspension and axle transforms
// keep authored meshes independent of all simulation and steering state.
export function adaptModel({ body, wheel, brake, lamp }: Model): VehicleRig {
  const root = new T.Group(), suspension = new T.Group();
  suspension.position.y = .75;
  body.position.y = -.75;
  root.add(suspension);
  suspension.add(body);
  const wheels: WheelRig[] = [];
  for (const x of [-.96, .96]) for (const z of [-1.18, 1.18]) {
    const pivot = new T.Group(), roller = new T.Group(), rim = wheel.clone();
    pivot.name = (z > 0 ? 'front' : 'rear') + (x > 0 ? '-left' : '-right') + '-steering-pivot';
    roller.name = 'wheel-axle';
    if (x < 0) rim.rotation.y = Math.PI;
    pivot.position.set(x, .46, z);
    roller.add(rim);
    pivot.add(roller);
    root.add(pivot);
    wheels.push({ pivot, roller, x, z, front: z > 0, spin: 0 });
  }
  return { root, suspension, wheels, brake, lamp };
}

// Batch the static parts of each moving assembly by surface finish.
function assembly() {
  const parts = new Map<Finish, T.BufferGeometry[]>();
  function add(geo: T.BufferGeometry, mat: Finish, p: Point = [0, 0, 0], rot: Point = [0, 0, 0]) {
    geo.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rot))).translate(...p);
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat)!.push(geo.index ? geo.toNonIndexed() : geo);
  }
  function box(mat: Finish, p: Point, size: Point, bevel = 0, rot?: Point) {
    add(bevel ? new RoundedBoxGeometry(...size, 2, bevel) : new T.BoxGeometry(...size), mat, p, rot);
  }
  function rod(mat: Finish, a: Point, b: Point, r: number) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b);
    const geo = new T.CylinderGeometry(r, r, start.distanceTo(end) + r * .33, 12);
    const dir = end.clone().sub(start).normalize();
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir));
    add(geo, mat, start.lerp(end, .5).toArray());
  }
  function finish() {
    const group = new T.Group();
    parts.forEach((pieces, mat) => {
      const mesh = new T.Mesh(mergeGeometries(pieces), mat);
      mesh.receiveShadow = true;
      mesh.castShadow = !mat.transparent;
      group.add(mesh);
    });
    return group;
  }
  return { add, box, rod, finish };
}

type Panel = 'side' | 'tail' | 'roof' | 'hood';
const finishes = new WeakMap<Finish, Finish[]>();
// Cache immutable variants per base material. Swap mesh references only.
export function paintSelector(rig: VehicleRig) {
  const panels: [T.Mesh, Finish][] = [];
  rig.suspension.traverse(mesh => {
    if (mesh instanceof T.Mesh && mesh.material.name.startsWith('sr:')) panels.push([mesh,mesh.material]);
  });
  return (index: number) => {
    for (const [mesh,base] of panels) {
      if (index < 0) { mesh.material = base; continue; }
      const variants = finishes.get(base) ?? [];
      if (!variants[index]) {
        const mat = base.clone(), part = base.name.slice(3);
        const [,body,accent] = liveries[index];
        if (part === 'accent' || part === 'body') mat.color.set(part === 'accent' ? accent : body);
        else { mat.color.set(0xffffff); mat.map = livery(part as Panel,index); }
        if (index === 4) mat.metalness = .44;
        variants[index] = mat;
        finishes.set(base,variants);
      }
      mesh.material = variants[index];
    }
  };
}

function livery(panel: Panel | 'wing' | 'glass', index = -1) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = panel === 'wing' ? 64 : panel === 'side' ? 256 : 512;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(1, canvas.height / 512);
  const navy = '#10182c', white = '#eef2f4', red = '#ed271a', yellow = '#ffc632';
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
  };
  function label(txt: string, x: number, y: number, size: number, color: string, width = 900) {
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 ' + size + 'px Arial, sans-serif';
    ctx.fillText(txt, x, y, width);
  }
  const slash = (x: number, w: number, c: string) => {
    ctx.save(); ctx.transform(1, 0, -.58, 1, 0, 0); rect(x, 0, w, 512, c); ctx.restore();
  };
  if (index >= 0) {
    const [name,base,accent,ink] = liveries[index];
    const dark = '#0b1320';
    const polygon = (color:string,...points:number[]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for(let i=0;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
      ctx.fill();
    };
    rect(0,0,1024,512,base);
    if (panel === 'side') {
      // Ice shards, flames, twin bands, a spear, pinstripes and polar ribbons.
      switch(index) {
        case 0:
          polygon(ink,0,380,0,0,470,310,960,50,715,430);
          for(let i=0;i<4;i++) polygon(accent,180*i,0,80+180*i,0,520+85*i,420);
          break;
        case 1:
          polygon(accent,0,0,390,240,180,60,780,350,1024,50,1024,300,660,390,0,310);
          polygon(ink,0,70,440,310,0,135);
          break;
        case 2:
          slash(260,286,accent); slash(580,64,ink); slash(784,320,accent);
          break;
        case 3:
          polygon(accent,0,0,1024,250,1024,330,600,260,740,390,0,240);
          polygon(ink,0,260,0,200,580,380);
          break;
        case 4:
          for(let j=0;j<6;j++) slash(190+44*j,32-j*5,accent);
          rect(0,285,1024,12,ink);
          break;
        case 5:
          for(let j=0;j<3;j++){
            ctx.strokeStyle=[ink,accent,dark][j];ctx.lineWidth=48;
            ctx.beginPath(); ctx.moveTo(0,48+j*55);
            ctx.bezierCurveTo(390,620,680,20+j*50,1024,24+j*55);ctx.stroke();
          }
      }
      rect(0,368,1024,144,dark); rect(0,353,1024,15,accent);
      rect(437,76,250,208,dark);rect(442,80,240,11,accent);
      label('SR',505,217,121,white,104);label('27',626,219,129,yellow,92);
      label('WINTER SERIES',562,263,32,white);
      label('N O R D    /    '+name.toUpperCase(),540,422,38,white,280);
      for (const x of [401,707]) rect(x,0,3,478,'#161520a0');
    } else if (panel === 'tail') {
      for(const x of [0,1024]){
        const sign = x ? -1 : 1;
        polygon(accent,x,0,x+sign*450,0,x+sign*245,400,x,400);
        polygon(ink,x,205,x+sign*372,435,x,435);
      }
      rect(0,345,1024,170,dark);rect(0,340,1024,12,accent);
      label('N O R D',512,171,96,ink);
      label(name.toUpperCase()+'   /   RACING',512,215,32,ink);
      rect(355,248,314,80,dark);label('SR  •  027',512,310,58,white);
      for(const x of [155,869]) label('POLAR  TYRES',x,405,30,white);
    } else {
      const x = [380,312,440,260,324,584][index];
      const w = [150,260,138,278,56,192][index];
      const skew = [210,-210,0,300,0,-120][index];
      for(const [offset,width,color] of [[0,w,accent],[w+22,21,ink],[w+58,10,accent]] as const)
        polygon(color,x+offset,0,x+offset+width,0,x+offset+width+skew,512,x+offset+skew,512);
      if(panel==='roof'){
        rect(367,95,290,322,dark);label('27',512,349,268,white,268);
      } else {
        rect(415,43,194,46,dark);label('N O R D',512,78,35,white);
      }
    }
  } else if (panel === 'glass') {
    label('27', 512, 268, 186, yellow);
    label('A. HOLM   /   S. VIK', 512, 382, 66, white);
  } else if (panel === 'wing') {
    rect(0, 0, 1024, 512, navy);
    label('N O R D    /    M O T O R S P O R T', 512, 392, 338, white);
  } else if (panel === 'roof') {
    rect(0, 0, 1024, 512, white); slash(615, 332, red); slash(586, 20, navy);
    label('27', 468, 350, 270, navy);
  } else if (panel === 'tail') {
    rect(0, 0, 1024, 512, red);
    rect(0, 52, 1024, 198, white);
    rect(0, 241, 1024, 16, navy);
    rect(0, 344, 1024, 180, navy);
    label('N O R D', 512, 153, 87, navy);
    label('R A L L Y   T E A M', 512, 199, 28, navy);
    rect(358, 261, 308, 82, navy); rect(379, 271, 266, 62, white);
    label('SR • 027', 512, 323, 58, navy);
    for (const x of [155, 869]) {
      label('FROST', x, 317, 53, white);
      label('POLAR  TYRES', x, 404, 29, white);
    }
  } else {
    rect(0, 0, 1024, 512, white);
    slash(46, 334, red); slash(379, 236, navy); slash(632, 26, red); slash(944, 245, red);
    rect(0, 369, 1024, 143, navy); rect(0, 355, 1024, 14, red);
    label('N', 303, 258, 271, white);
    rect(438, 80, 246, 208, navy); rect(444, 90, 234, 14, yellow);
    label('ARCTIC', 526, 205, 76, white, 147);
    label('27', 636, 220, 129, yellow, 74);
    label('SNOW  RALLY', 558, 266, 34, white);
    label('N O R D   M O T O R S P O R T', 515, 424, 32, white, 291);
    for (const x of [401, 707]) rect(x, 0, 3, 478, '#161520a0');
  }
  if (panel === 'side' || panel === 'tail') {
    let seed = 2034;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    const dirt = ctx.createLinearGradient(0, 232, 0, 512);
    dirt.addColorStop(0, '#59463000'); dirt.addColorStop(1, '#6d5f50b0');
    ctx.fillStyle = dirt; ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 22000; i++) {
      const x = random() * 1024, y = 512 - random() ** 2 * 221 + 25 * Math.sin(x * .033);
      rect(x, y, random() * 5, random() * 6, random() < .56 ? '#d4cec451' : '#351d142d');
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return map;
}

const standard = (color: number, roughness = .65, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
function winterWheel() {
  const { add, box, finish } = assembly();
  const tire = standard(0x1a191a, .97), block = standard(0x302e2d, .9), alloy = standard(0xd3d5d4, .33, .59);
  const disk = standard(0x464340, .54, .65);
  const axle: Point = [0, 0, Math.PI / 2];
  const ring = (r: number, tube: number, x: number, mat: Finish) => add(new T.TorusGeometry(r, tube, 7, 48), mat, [x, 0, 0], [0, Math.PI / 2, 0]);
  add(new T.CylinderGeometry(WHEEL_RADIUS - .012, WHEEL_RADIUS - .012, .235, 48), tire, [0, 0, 0], axle);
  ring(.332, .065, .071, tire);
  ring(.35, .004, .138, block);
  ring(.303, .005, .135, block);
  ring(.071, .007, .173, disk);
  ring(.118, .012, .128, disk);
  ring(.278, .016, .137, alloy);
  add(new T.CylinderGeometry(.249, .249, .025, 40), disk, [.12, 0, 0], axle);
  add(new T.CylinderGeometry(.075, .075, .05, 32), alloy, [.146, 0, 0], axle);
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24;
    for (const s of [-1, 1]) box(block, [s * .066, .391 * Math.cos(a), .391 * Math.sin(a)], [.133, .018, .034], 0, [a, s * .28, 0]);
    if (i % 3 === 0) box(alloy, [.15, .164 * Math.cos(a), .164 * Math.sin(a)], [.032, .223, .024], 0, [a, 0, .065]);
    if (i % 8 === 0) add(new T.CylinderGeometry(.012, .012, .016, 6), tire, [.173, .052 * Math.cos(a), .052 * Math.sin(a)], axle);
  }
  return finish();
}

export function createVehicle() {
  const { add, box, rod, finish } = assembly();
  const paint = (color: number, map: T.Texture | null = null) => new T.MeshPhysicalMaterial({
    color, map, metalness: .19, roughness: .29, clearcoat: 1, clearcoatRoughness: .16, side: T.DoubleSide
  });
  const side = paint(0xffffff, livery('side')), tail = paint(0xffffff, livery('tail'));
  const red = paint(0xe62619), white = paint(0xeef2f5), roof = paint(0xffffff, livery('roof'));
  const hood = white.clone();
  for(const [part,mat] of Object.entries({side,tail,roof,hood,accent:red,body:white})) mat.name = 'sr:'+part;
  const trim = standard(0x10131c, .57), rubber = standard(0x1a1919, .93), metal = standard(0x90959c, .3, .78);
  const carbon = standard(0x161923, .38, .33), snow = standard(0xbdbbc0, .96);
  const wing = standard(0xffffff, .4, .24); wing.map = livery('wing');
  const decals = standard(0xffffff); decals.map = livery('glass'); decals.transparent = true; decals.depthWrite = false; decals.side = T.DoubleSide;
  const glass = new T.MeshPhysicalMaterial({ color: 0x273744, transparent: true, opacity: .81, roughness: .09, metalness: .18, clearcoat: 1, side: T.DoubleSide, depthWrite: false });
  const lens = new T.MeshPhysicalMaterial({ color: 0xc4d9e1, transparent: true, opacity: .24, roughness: .1, clearcoat: 1 });
  const brake = standard(0x990806, .22), lamp = standard(0xfff1ce, .16);
  brake.emissive.set(0xff1203); brake.emissiveIntensity = .54;
  lamp.emissive.set(0xffdc98); lamp.emissiveIntensity = 4;
  function patch(mat: Finish, steps: number, rows: number, point: (u: number, v: number) => Point, uv?: (p: Point) => number[]) {
    const geo = new T.PlaneGeometry(1, 1, steps, rows);
    for (let j = 0; j <= rows; j++)for (let i = 0; i <= steps; i++) {
      const k = j * (steps + 1) + i, u = i / steps, v = 1 - j / rows, p = point(u, v);
      geo.attributes.position.setXYZ(k, ...p);
      if (uv) { const [x, y] = uv(p); geo.attributes.uv.setXY(k, x, y); }
    }
    geo.computeVertexNormals(); add(geo, mat);
  }
  // Sweep the beltline, crown and wheel openings along the body.
  const width = (z: number) => .981 + .145 * Math.exp(-(((Math.abs(z) - 1.18) / .575) ** 4)) - .073 * (z / 2.1) ** 8;
  const belt = (z: number) => 1.14 - .047 * z - .087 * (z / 2.1) ** 6;
  const arch = (z: number) => {
    const d = Math.abs(z) - 1.18;
    return Math.abs(d) > .5 ? .236 : .46 + Math.sqrt(Math.max(0, .25 - d * d));
  };
  for (const s of [-1, 1]) {
    patch(side, 168, 10, (u, v) => {
      const z = u * 4.2 - 2.1, y = arch(z) * (1 - v) + belt(z) * v;
      return [s * (width(z) - .041 * (1 - v) ** 5 - .04 * v ** 8 + .018 * Math.sin(y * 14)), y, z];
    }, ([, y, z]) => [.5 - z * s / 4.2, (y - .23) / 1.02]);
    for (const axle of [-1.18, 1.18]) {
      for (let i = 0; i < 24; i++) {
        const edge = (a: number): Point => {
          const z = axle + .505 * Math.cos(a);
          return [s * (width(z) - .009), .46 + .505 * Math.sin(a), z];
        };
        rod(carbon, edge(i * Math.PI / 24), edge((i + 1) * Math.PI / 24), .019);
        if ((i * 19) % 7 < 4) rod(snow, edge(i * Math.PI / 24), edge((i + .92) * Math.PI / 24), .020);
      }
      box(rubber, [s * .949, .294, axle - .534], [.335, .39, .034], .015, [-.11, 0, 0]);
      box(snow, [s * .949, .133, axle - .573], [.31, .035, .017]);
    }
    box(carbon, [s * 1.025, .244, 0], [.183, .127, 1.34], .035);
    box(red, [s * 1.106, .277, 0], [.04, .038, 1.34]);
    box(trim, [s * .986, 1.013, -.317], [.05, .045, .196], .017);
  }
  patch(hood, 24, 42, (u, v) => {
    const z = 4.2 * v - 2.1, a = u * 2 - 1;
    return [a * (width(z) - .02), belt(z) + .058 * (1 - a ** 4), z];
  });
  for (const s of [-1, 1]) {
    patch(red, 20, 5, (u, v) => {
      const z = -1.81 + u * 2.97;
      return [s * (.937 * v + (1 - v) * (width(z) - .025)), belt(z) * (1 - v) + (.105 * (1 - u) + 1.128) * v, z];
    });
  }
  patch(tail, 24, 12, (u, v) => [(1 - 2 * u) * (.9 + .027 * Math.sin(v * 3)), .226 + v * .89, -2.101 - .071 * Math.sin(v * Math.PI) - .043 * (1 - (u * 2 - 1) ** 4)]);
  box(red, [0, 1.073, -2.013], [1.795, .152, .293], .061);
  box(carbon, [0, 1.124, -2.08], [1.749, .058, .182], .022);
  box(trim, [0, .522, 0], [1.563, .58, 3.92], .11);
  box(trim, [0, .997, -.31], [1.69, .215, 2.66], .07);
  box(carbon, [0, .37, -2.15], [1.78, .044, .103], .021);
  box(carbon, [0, .258, -2.053], [1.88, .185, .326], .06);
  for (let i = -3; i <= 3; i++)box(trim, [i * .18, .2, -2.14], [.028, .16, .284], 0, [.22, 0, 0]);
  for (const s of [-1, 1]) {
    box(trim, [s * .738, .941, -2.141], [.51, .21, .155], .073, [0, -s * .23, s * .08]);
    for (const y of [.925, .989]) box(brake, [s * .731, y, -2.219], [.401, .034, .044], .016, [0, -s * .23, s * .08]);
    box(brake, [s * .925, .977, -2.17], [.039, .127, .071], .016);
    box(trim, [s * .823, .502, -2.14], [.223, .161, .116], .035);
    box(brake, [s * .823, .529, -2.201], [.157, .024, .021]);
    rod(metal, [s * .69, .26, -2.09], [s * .69, .26, -2.306], .083);
    rod(trim, [s * .69, .26, -2.301], [s * .69, .26, -2.324], .063);
  }
  // Curved glazing around a tapered cabin, with solid pillars and cage.
  const pane = (s: number, u: number, v: number): Point => [
    s * (.937 - .181 * v + .032 * Math.sin(v * Math.PI)),
    1.232 - .106 * u + v * (.475 + .097 * u) + .032 * Math.sin(u * Math.PI),
    -1.808 + .423 * v + u * (2.966 - 1.088 * v)
  ];
  for (const s of [-1, 1]) {
    patch(glass, 20, 6, (u, v) => pane(s, u, v));
    patch(red, 5, 6, (u, v) => pane(s, .092 * u, v));
    patch(decals, 6, 3, (u, v) => {
      const [x, y, z] = pane(s, .105 + .305 * (s === 1 ? 1 - u : u), v);
      return [x + .009 * s, y, z];
    });
    for (const u of [0, .43, 1]) {
      for (let j = 0; j < 5; j++)rod(u === .43 ? trim : white, pane(s, u, j / 5), pane(s, u, (j + 1) / 5), u === .43 ? .039 : .052);
    }
    for (let j = 0; j < 12; j++) rod(trim, pane(s, j / 12, 0), pane(s, (j + 1) / 12, 0), .027);
    rod(metal, [s * .71, 1.12, -1.55], [-s * .69, 1.635, -1.17], .027);
    rod(metal, [s * .78, 1.09, .9], [s * .67, 1.62, .36], .034);
    box(rubber, [s * .406, 1.208, -.28], [.449, .574, .243], .113, [-.15, 0, 0]);
    box(trim, [s * .406, 1.504, -.317], [.285, .245, .204], .065);
    rod(trim, [s * .894, 1.18, .734], [s * 1.081, 1.253, .68], .034);
    box(red, [s * 1.125, 1.279, .693], [.246, .138, .159], .06, [0, s * .24, 0]);
    box(metal, [s * 1.128, 1.279, .627], [.202, .092, .045], .022, [0, s * .24, 0]);
  }
  for (const end of [0, 1]) {
    patch(glass, 18, 6, (u, v) => {
      const [x, y, z] = pane(1, end, v), a = u * 2 - 1;
      return [a * x, y + .04 * (1 - a * a), z + (end ? 1 : -1) * .087 * (1 - a * a)];
    });
  }
  patch(roof, 24, 18, (u, v) => [(2 * u - 1) * .774, 1.721 + .062 * Math.sin(v * Math.PI) - .032 * (2 * u - 1) ** 4, -1.421 + 1.942 * v]);
  for (const s of [-1, 1]) {
    rod(white, [s * .765, 1.685, -1.4], [s * .765, 1.68, .49], .037);
    rod(trim, [s * .753, 1.647, .525], [s * .776, 1.64, -1.29], .016);
    rod(trim, [s * .872, 1.136, 1.169], [s * .134, 1.182, 1.235], .015);
  }
  box(trim, [0, 1.265, -1.857], [.847, .033, .048], .015, [0, 0, .052]);
  box(red, [0, 1.794, .118], [.555, .155, .495], .073);
  box(trim, [0, 1.803, .353], [.451, .083, .044], .02);
  rod(trim, [0, 1.766, -.562], [0, 2.167, -.694], .009);
  rod(trim, [.286, 1.744, -.841], [.286, 2.014, -.889], .006);
  box(carbon, [0, 1.784, -1.999], [2.054, .075, .376], .03, [.102, 0, 0]);
  box(wing, [0, 1.804, -2.185], [1.818, .075, .016]);
  box(carbon, [0, 1.532, -1.946], [2.033, .05, .265], .019, [.16, 0, 0]);
  for (const s of [-1, 1]) {
    box(carbon, [s * 1.004, 1.662, -1.982], [.061, .353, .467], .029, [.19, 0, 0]);
    box(carbon, [s * .599, 1.47, -1.904], [.064, .647, .164], .028, [-.437, 0, 0]);
    box(carbon, [s * .844, 1.54, -1.689], [.062, .149, .661], .023, [.35, 0, 0]);
  }
  box(brake, [0, 1.65, -1.574], [.49, .029, .061]);
  // A radiused nose closes the bonnet above the intake and wraps the fenders.
  box(red, [0, .605, 1.991], [1.898, .812, .382], .117);
  box(carbon, [0, .816, 2.164], [1.603, .096, .095], .031);
  box(metal, [0, .856, 2.204], [1.114, .018, .024]);
  box(trim, [0, .955, 2.132], [.343, .034, .146], .015);
  for (const s of [-1, 1]) {
    rod(metal, [0, .898, 2.218], [s * .111, .842, 2.221], .013);
    box(carbon, [s * .821, .392, 2.139], [.19, .175, .094], .024);
    box(red, [s * .821, .382, 2.191], [.142, .104, .041], .017);
    box(trim, [s * .821, .382, 2.21], [.109, .084, .025], .012);
    box(red, [s * .874, .69, -2.011], [.149, .528, .19], .06);
    box(carbon, [s * 1.116, .801, -1.14], [.034, .088, .359], .016, [.107, 0, 0]);
    for (let j = 0; j < 4; j++)box(trim, [s * 1.119, .737, -1.25 + j * .069], [.031, .048, .02]);
  }
  box(trim, [0, .545, 2.157], [1.263, .492, .129], .064);
  for (let i = 0; i < 6; i++)box(carbon, [0, .351 + .074 * i, 2.221], [1.155, .02, .025]);
  box(carbon, [0, .201, 2.076], [1.989, .095, .395], .036);
  for (const s of [-1, 1]) {
    box(trim, [s * .692, .855, 2.137], [.527, .159, .166], .07, [0, s * .24, s * .115]);
    box(lamp, [s * .702, .866, 2.213], [.431, .043, .032], .013, [0, s * .24, s * .115]);
    box(lens, [s * .702, .866, 2.219], [.482, .124, .045], .02, [0, s * .24, s * .115]);
    rod(trim, [s * .772, .548, 2.13], [s * .772, .548, 2.188], .112);
    rod(lamp, [s * .772, .548, 2.187], [s * .772, .548, 2.199], .077);
    box(carbon, [s * .64, 1.098, 1.515], [.275, .047, .414], .022, [.134, 0, 0]);
  }
  return adaptModel({ body: finish(), wheel: winterWheel(), brake, lamp });
}

// Paint is shared across cars. Swap only this rig's meshes during recovery.
export function ghostFinish(rig: VehicleRig) {
  const originals = new Map<T.Mesh, T.Material>();
  const faded = new Map<T.Material, T.Material>();
  function swap(active: boolean) {
    if (active === (originals.size > 0)) return;
    if (!active) {
      originals.forEach((paint, mesh) => mesh.material = paint);
      originals.clear();
      return;
    }
    for (const part of [rig.suspension, ...rig.wheels.map(w => w.pivot)]) {
      part.traverse(mesh => {
        if (!(mesh instanceof T.Mesh)) return;
        const paint = mesh.material;
        originals.set(mesh, paint);
        if (!faded.has(paint)) {
          const copy = paint.clone();
          copy.transparent = true;
          copy.opacity *= .38;
          copy.depthWrite = false;
          faded.set(paint, copy);
        }
        mesh.material = faded.get(paint)!;
      });
    }
  }
  // Six fixed liveries bound this cache. Retain programs across recoveries.
  return Object.assign(swap, { dispose() {
    swap(false);
    faded.forEach(paint => paint.dispose());
    faded.clear();
  }});
}
