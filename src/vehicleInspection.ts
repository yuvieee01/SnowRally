import { CONFIG } from './config.ts';
import { createCar, stepCar, type Actions, type Car } from './physics.ts';
import { VehicleAnimator, type VehicleRig } from './vehicleAnimation.ts';
import type { TireTracks } from './tireTracks.ts';
import type { SnowSpray } from './environmentEffects.ts';

const idle: Actions = { accelerate: false, brake: false, left: false, right: false, drift: false, boost: false, reset: false };
const scenarios = ['Forward', 'Reverse', 'Brake', 'Steer left', 'Steer right', 'Drift', 'Stop', 'Uneven road'] as const;
type Scenario = typeof scenarios[number];

// Development-only playback uses the same vehicle simulation and rig as gameplay.
export class VehicleInspection {
  car: Car = createCar();
  animator: VehicleAnimator;
  playing = false;
  private tick = 0;
  private carry = 0;
  private scenario: Scenario = 'Forward';
  private panel: HTMLDivElement;
  private range: HTMLInputElement;
  private readout: HTMLDivElement;
  constructor(private rig: VehicleRig, private tracks: TireTracks, private spray: SnowSpray) {
    this.animator = new VehicleAnimator(rig);
    this.panel = document.createElement('div');
    this.panel.className = 'inspection-panel';
    this.panel.innerHTML = `<strong>Vehicle inspection</strong>
      <div class="scenario-buttons">${scenarios.map(s => '<button type="button" data-scenario="' + s + '">' + s + '</button>').join('')}</div>
      <button type="button" class="playback">Play</button>
      <input aria-label="Playback position" type="range" min="0" max="240" value="0">
      <div class="inspection-readout"></div>`;
    document.body.appendChild(this.panel);
    this.range = this.panel.querySelector('input')!;
    this.readout = this.panel.querySelector('.inspection-readout')!;
    const button = this.panel.querySelector<HTMLButtonElement>('.playback')!;
    this.panel.querySelectorAll<HTMLButtonElement>('[data-scenario]').forEach(item => {
      item.onclick = () => {
        this.scenario = item.dataset.scenario as Scenario;
        this.playing = false; button.textContent = 'Play'; this.seek(0);
      };
    });
    button.onclick = () => {
      if (this.tick >= 240) this.seek(0);
      this.playing = !this.playing;
      button.textContent = this.playing ? 'Pause' : 'Play';
    };
    this.range.oninput = () => {
      this.playing = false; button.textContent = 'Play'; this.seek(Number(this.range.value));
    };
    this.seek(0);
  }
  private actions(): Actions {
    const t = this.tick * CONFIG.step;
    switch (this.scenario) {
      case 'Forward': return { ...idle, accelerate: true };
      case 'Reverse': return { ...idle, brake: true };
      case 'Brake': return { ...idle, accelerate: t < 1, brake: t >= 1 };
      case 'Steer left': return { ...idle, accelerate: true, left: t > 0.6 };
      case 'Steer right': return { ...idle, accelerate: true, right: t > 0.6 };
      case 'Drift': return { ...idle, accelerate: true, right: t > 0.6, drift: t > 0.6 };
      case 'Stop': return { ...idle, accelerate: t < 0.8, brake: t >= 0.8 && t < 1.2 };
      case 'Uneven road': return { ...idle, accelerate: true };
    }
  }
  private advance() {
    const input = this.actions();
    stepCar(this.car, input, CONFIG.step);
    this.animator.update(this.car, input, CONFIG.step);
    this.tracks.update(this.car);
    this.spray.update(this.car, input, CONFIG.step, 1);
    this.tick++;
  }
  private seek(tick: number) {
    this.car = createCar(); this.tick = 0; this.carry = 0; this.tracks.clear(); this.spray.clear();
    this.animator = new VehicleAnimator(this.rig);
    for (const w of this.rig.wheels) { w.spin = 0; w.roller.rotation.x = 0; }
    this.animator.update(this.car, idle, CONFIG.step);
    while (this.tick < tick) this.advance();
    this.refresh();
  }
  private refresh() {
    this.range.value = String(this.tick);
    const front = this.rig.wheels.find(w => w.front)!;
    this.readout.textContent = `t ${(this.tick * CONFIG.step).toFixed(2)}s · steer ${(front.pivot.rotation.y * 180 / Math.PI).toFixed(1)}° · axle ${front.spin.toFixed(2)} rad · suspension ${(this.rig.suspension.rotation.x * 180 / Math.PI).toFixed(1)}°`;
  }
  update(dt: number) {
    if (this.playing) {
      this.carry += dt;
      while (this.carry >= CONFIG.step && this.tick < 240) { this.advance(); this.carry -= CONFIG.step; }
      if (this.tick >= 240) {
        this.playing = false;
        this.panel.querySelector('.playback')!.textContent = 'Play';
      }
      this.refresh();
    }
    return this.car;
  }
}
