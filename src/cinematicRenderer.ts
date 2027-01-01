import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export type Quality = 'low' | 'medium' | 'high';
export type GraphicsSettings = { quality: Quality; blur: number };
export const graphicsDefaults: Readonly<GraphicsSettings> = { quality: 'medium', blur: 0.5 };
export function loadGraphics(): GraphicsSettings {
  try {
    const saved = JSON.parse(localStorage.getItem('snow-rally-graphics') ?? '{}');
    return {
      quality: ['low', 'medium', 'high'].includes(saved.quality) ? saved.quality : graphicsDefaults.quality,
      blur: typeof saved.blur === 'number' ? Math.max(0, Math.min(1, saved.blur)) : graphicsDefaults.blur,
    };
  } catch { return { ...graphicsDefaults }; }
}
export function saveGraphics(settings: GraphicsSettings) {
  try { localStorage.setItem('snow-rally-graphics', JSON.stringify(settings)); } catch { /* Storage may be unavailable. */ }
}
export class CinematicRenderer {
  private composer: EffectComposer;
  private grade: ShaderPass;
  private rotation = new THREE.Quaternion();
  private eye = new THREE.Vector3();
  private camera: THREE.Camera;
  constructor (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.camera = camera;
    this.composer = new EffectComposer(renderer);
    const target = this.composer.readBuffer;
    target.samples = 2;
    target.depthTexture = new THREE.DepthTexture(target.width, target.height);
    this.composer.addPass(new RenderPass(scene, camera));
    this.grade = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null }, depthMap: { value: null }, unproject: { value: new THREE.Matrix4() },
        local: { value: new THREE.Matrix4() }, travel: { value: new THREE.Vector3() },
        sun: { value: new THREE.Vector3() }, shutter: { value: 0 }, turn: { value: 0 }, detail: { value: 0 }
      },
      vertexShader: `varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tDiffuse, depthMap;
        uniform mat4 unproject, local;
        uniform vec3 travel, sun;
        uniform float shutter, turn;
        uniform int detail;
        varying vec2 vUv;

        // Reproject visible scenery using camera-space translation and yaw.
        // Exclude the rig in its own coordinates, even during countersteer.
        vec3 integrateMotion(vec3 c, vec3 eye) {
          vec3 p = (local * vec4(eye,1.)).xyz;
          if (shutter<=0. || (abs(p.x)<1.31 && abs(p.z)<2.45 && p.y<2.3)) return c;
          vec3 displacement = travel + turn * vec3(eye.z,0.,-eye.x);
          vec3 past = eye + displacement * shutter;
          vec2 focal = .5 / vec2(unproject[0][0],unproject[1][1]);
          vec2 offset = clamp(focal*(eye.xy/eye.z-past.xy/past.z),vec2(-.027),vec2(.027));
          if(dot(offset,offset)<.00000025) return c;
          int taps = detail==2 ? 8 : (detail==1 ? 5 : 3);
          for(int i=1; i<=8; i++){
            if(i>taps)break;
            c += texture2D(tDiffuse,vUv+offset*(float(i)/float(taps)-.5)).rgb;
          }
          return c/float(taps+1);
        }

        vec3 scatter(vec3 c, float distanceToEye) {
          if (detail==0 || sun.z<=0. || distanceToEye<10.) return c;
          vec2 diff = sun.xy-vUv;
          float radius = length(diff);
          if(radius>.48) return c;
          // Only unobstructed sky samples contribute, and only behind distant geometry.
          float sky=0.;
          int taps=detail==2?12:5;
          for(int i=0;i<12;i++){
            if(i>=taps)break;
            vec2 coord = vUv+diff*(float(i)/float(taps));
            float d=texture2D(depthMap,coord).r;
            sky+=step(.99999,d);
          }
          float openSky=step(.99999,texture2D(depthMap,sun.xy).r);
          float air = smoothstep(10.,55.,distanceToEye);
          float halo = exp(-radius*11.)*.6*openSky;
          float glow = openSky*sky/float(taps)*exp(-radius*7.)*.51;
          return c + vec3(1.,.88,.72)*air*(halo+glow)*(1.-smoothstep(.36,.48,radius));
        }
        void main() {
          float depth=texture2D(depthMap,vUv).r;
          vec4 point=unproject*vec4(vUv*2.-1.,depth*2.-1.,1.);
          vec3 eye=point.xyz/point.w;
          vec3 c=integrateMotion(texture2D(tDiffuse,vUv).rgb,eye);
          c=scatter(c,-eye.z);
          float lum = dot(c, vec3(.2126,.7152,.0722));
          c = mix(vec3(lum),c,.98);
          c *= mix(vec3(.925,.969,1.033),vec3(1.025,1.01,.997),smoothstep(.21,1.35,lum));
          gl_FragColor = vec4(max(c,vec3(0.)),1.);
        }`,
    });
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }
  prepareRecovery(renderer: THREE.WebGLRenderer, scene: THREE.Scene, car: THREE.Object3D) {
    // Compile for the same linear output as the race pass, not the canvas.
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(this.composer.readBuffer);
      renderer.compile(car, this.camera, scene);
    } finally {
      renderer.setRenderTarget(previous);
    }
  }
  dispose() {
    for (const pass of this.composer.passes) pass.dispose();
    this.composer.dispose();
  }
  resize(width: number, height: number, pixelRatio: number) {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
  }
  render(speed: number, blur: number, quality: Quality, root: THREE.Group, light: THREE.Vector3,
    motion: { vx: number; vz: number; yawRate: number }, daylight=true) {
    const u = this.grade.uniforms, camera = this.camera;
    camera.updateMatrixWorld();
    root.updateMatrixWorld();
    u.depthMap.value = this.composer.readBuffer.depthTexture;
    u.local.value.copy(root.matrixWorld).invert().multiply(camera.matrixWorld);
    u.unproject.value.copy(camera.projectionMatrixInverse);
    u.travel.value.set(motion.vx, 0, motion.vz).applyQuaternion(this.rotation.copy(camera.quaternion).invert());
    u.turn.value = .55 * THREE.MathUtils.clamp(motion.yawRate, -1, 1);
    u.shutter.value = THREE.MathUtils.smoothstep(speed, 3, 19) * blur * .051;
    u.detail.value = quality === 'high' ? 2 : quality === 'medium' ? 1 : 0;
    this.eye.copy(light).transformDirection(camera.matrixWorldInverse);
    const visible = this.eye.z < -.1;
    this.eye.applyMatrix4(camera.projectionMatrix);
    const inView = daylight && visible && Math.abs(this.eye.x) < 1 && Math.abs(this.eye.y) < 1;
    u.sun.value.set(.5 + .5 * this.eye.x, .5 + .5 * this.eye.y, inView ? 1 : 0);
    this.composer.render();
  }
}
