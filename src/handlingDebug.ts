import { speed, type Actions, type Car } from './physics.ts';

export class HandlingDebug {
  private panel = document.createElement('pre');
  private elapsed = 0;
  private direction = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private velocityArrow = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  constructor() {
    this.panel.setAttribute('aria-label', 'Development handling telemetry');
    Object.assign(this.panel.style, {
      position: 'fixed', left: '12px', bottom: '70px', zIndex: '20',
      background: '#101b26e8', color: '#d5efff', padding: '12px',
      font: '12px/1.45 monospace', pointerEvents: 'none', margin: '0',
    });
    this.direction.setAttribute('viewBox', '0 0 100 74');
    this.direction.setAttribute('width', '100');
    this.direction.setAttribute('height', '74');
    this.direction.setAttribute('aria-label', 'Heading and travel direction');
    this.direction.innerHTML = '<circle cx="50" cy="38" r="28" fill="none" stroke="#526779"/>'
      + '<path d="M50 62 V10 M43 19 L50 10 L57 19" fill="none" stroke="#ffab68" stroke-width="3"/>';
    this.velocityArrow.innerHTML = '<path d="M50 62 V10 M43 19 L50 10 L57 19" fill="none" stroke="#6de2ff" stroke-width="2"/>';
    this.direction.appendChild(this.velocityArrow);
    const wrapper = document.createElement('div');
    Object.assign(wrapper.style, { position: 'fixed', left: '12px', bottom: '70px', zIndex: '20', pointerEvents: 'none' });
    this.panel.style.position = 'static';
    const legend = document.createElement('div');
    legend.style.cssText = 'background:#101b26e8;color:#d5efff;font:11px monospace;padding:4px 12px';
    legend.innerHTML = '<span style="color:#ffab68">Heading</span> / <span style="color:#6de2ff">Travel</span>';
    wrapper.append(this.panel, this.direction, legend);
    document.body.appendChild(wrapper);
  }
  update(car: Car, input: Actions, dt: number) {
    this.elapsed += dt;
    if (this.elapsed < 0.1) return;
    this.elapsed = 0;
    const s = Math.sin(car.yaw), c = Math.cos(car.yaw);
    const forward = car.vx * s + car.vz * c;
    const lateral = car.vx * c - car.vz * s;
    const travelAngle = Math.atan2(lateral, forward);
    this.velocityArrow.setAttribute('transform', `rotate(${-travelAngle * 180 / Math.PI} 50 38)`);
    this.velocityArrow.style.display = speed(car) > 0.5 ? '' : 'none';
    const degrees = (v: number) => (v * 180 / Math.PI).toFixed(1);
    this.panel.textContent = [
      'HANDLING TELEMETRY',
      `Steer input ${Number(input.left) - Number(input.right)}  Shift ${Number(input.drift)}`,
      `Steer ${degrees(car.steering)}°  assist ${degrees(car.assist)}°`,
      `Forward ${forward.toFixed(1)}  lateral ${lateral.toFixed(1)} m/s`,
      `Yaw ${degrees(car.yawRate)}°/s  slip ${degrees(car.slip)}°`,
      `Lateral accel ${car.lateralAcceleration.toFixed(2)} m/s²`,
      `Grip F/R ${car.frontGrip.toFixed(1)} / ${car.rearGrip.toFixed(1)}`,
      `Speed ${(speed(car) * 3.6).toFixed(1)} km/h  ${car.surface}`,
      `Drift ${Number(car.drift)}  XP ${car.xp.toFixed(1)}`,
    ].join('\n');
  }
}
