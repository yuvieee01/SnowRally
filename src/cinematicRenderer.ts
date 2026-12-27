import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export type Quality = 'low' | 'medium' | 'high';
export type GraphicsSettings = { quality: Quality; blur: number };
const defaults: GraphicsSettings = { quality: 'medium', blur: 0.35 };
export function loadGraphics(): GraphicsSettings {
  try {
    const saved = JSON.parse(localStorage.getItem('snow-rally-graphics') ?? '{}');
    return {
      quality: ['low', 'medium', 'high'].includes(saved.quality) ? saved.quality : defaults.quality,
      blur: typeof saved.blur === 'number' ? Math.max(0, Math.min(1, saved.blur)) : defaults.blur,
    };
  } catch { return { ...defaults }; }
}
export function saveGraphics(settings: GraphicsSettings) {
  try { localStorage.setItem('snow-rally-graphics', JSON.stringify(settings)); } catch { /* Storage may be unavailable. */ }
}
export class CinematicRenderer {
  private composer: EffectComposer;
  private grade: ShaderPass;
  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.composer = new EffectComposer(renderer);
    this.composer.renderTarget1.samples = 2;
    this.composer.renderTarget2.samples = 2;
    this.composer.addPass(new RenderPass(scene, camera));
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, blurAmount: { value: 0 } },
      vertexShader: `varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float blurAmount; varying vec2 vUv;
        void main() {
          vec2 radial = vUv - vec2(0.5, 0.52);
          float edge = smoothstep(0.22, 0.72, length(radial));
          vec2 offset = radial * blurAmount * edge;
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          if (blurAmount > 0.0001) {
            c = c * 0.4 + texture2D(tDiffuse, vUv - offset * 0.5).rgb * 0.3
              + texture2D(tDiffuse, vUv - offset).rgb * 0.3;
          }
          float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(lum), c, 1.035);
          c *= mix(vec3(0.965, 0.99, 1.035), vec3(1.035, 1.005, 0.97), smoothstep(0.2, 1.1, lum));
          gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
        }`,
    });
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }
  resize(width: number, height: number, pixelRatio: number) {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
  }
  render(speed: number, blur: number) {
    this.grade.uniforms.blurAmount.value = Math.min(1, speed / 40) * blur * 0.075;
    this.composer.render();
  }
}
