import type { WebGLRenderer } from 'three';

export class RenderStats {
  private panel = document.createElement('div');
  private elapsed = 0;
  private frames = 0;
  private cpu = 0;
  constructor() {
    this.panel.className = 'render-stats';
    document.body.appendChild(this.panel);
  }
  update(renderer: WebGLRenderer, dt: number, cpuMs: number) {
    this.elapsed += dt; this.frames++; this.cpu += cpuMs;
    if (this.elapsed < 1) return;
    const info = renderer.info;
    this.panel.textContent = `${(this.frames / this.elapsed).toFixed(1)} FPS · CPU ${(this.cpu / this.frames).toFixed(1)} ms · ${info.render.calls} calls · ${Math.round(info.render.triangles / 1000)}k tris · ${info.memory.textures} textures`;
    this.elapsed = 0; this.frames = 0; this.cpu = 0;
  }
}
