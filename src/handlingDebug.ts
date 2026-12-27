import { speed, type Actions, type Car } from './physics.ts';

export class HandlingDebug {
  private panel = document.createElement('pre');
  private elapsed = 0;
  constructor() {
    this.panel.setAttribute('aria-label', 'Development handling telemetry');
    Object.assign(this.panel.style, {
      position: 'fixed', left: '12px', bottom: '70px', zIndex: '20',
      background: '#101b26e8', color: '#d5efff', padding: '12px',
      font: '12px/1.45 monospace', pointerEvents: 'none', margin: '0',
    });
    document.body.appendChild(this.panel);
  }
  update(car: Car, input: Actions, dt: number) {
    this.elapsed += dt;
    if (this.elapsed < 0.1) return;
    this.elapsed = 0;
    const s = Math.sin(car.yaw), c = Math.cos(car.yaw);
    const forward = car.vx * s + car.vz * c;
    const lateral = car.vx * c - car.vz * s;
    const degrees = (v: number) => (v * 180 / Math.PI).toFixed(1);
    this.panel.textContent = [
      'HANDLING TELEMETRY',
      `Input A/D ${Number(input.left) - Number(input.right)}  Shift ${Number(input.drift)}`,
      `Steer ${degrees(car.steering)}°  assist ${degrees(car.assist)}°`,
      `Forward ${forward.toFixed(1)}  lateral ${lateral.toFixed(1)} m/s`,
      `Yaw ${degrees(car.yawRate)}°/s  slip ${degrees(car.slip)}°`,
      `Grip F/R ${car.frontGrip.toFixed(1)} / ${car.rearGrip.toFixed(1)}`,
      `Speed ${(speed(car) * 3.6).toFixed(1)} km/h  ${car.surface}`,
      `Drift ${Number(car.drift)}  XP ${car.xp.toFixed(1)}`,
    ].join('\n');
  }
}
