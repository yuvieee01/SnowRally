import type { Car, Actions } from './physics.ts';
import { WHEEL_RADIUS } from './vehicleAnimation.ts';

export const gearbox = { ratios: [0, 5.2, 3.55, 2.7, 2.19, 1.83, 1.53], reverse: 4.75,
  finalDrive: 4.5, idle: 980, up: 6850, down: 3900, lockout: .42, duration: .16 };

export class Transmission {
  gear = 0;
  rpm = gearbox.idle;
  load = 0;
  shift = 0;
  private lock = 0;
  private time = 0;
  get label() { return this.gear < 0 ? 'R' : this.gear ? String(this.gear) : 'N'; }
  update(car: Readonly<Car>, input: Actions, dt: number) {
    const g = gearbox;
    const forward = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);
    const wheel = Math.abs(forward) * 60 / (2 * Math.PI * WHEEL_RADIUS) * g.finalDrive;
    const old = this.gear;
    this.lock -= dt;
    this.time += dt;
    this.shift = Math.max(0, this.shift - dt);
    if (forward < -.1 || (forward <= 0 && input.brake)) this.gear = -1;
    else if (Math.abs(forward) < .1 && !input.accelerate) this.gear = 0;
    else if (old <= 0) this.gear = 1;
    else if (this.lock <= 0) {
      const coupled = wheel * g.ratios[old];
      if (coupled >= g.up && old < 6) this.gear++;
      else if (coupled < g.down && old > 1) this.gear--;
    }
    const change = this.gear - old;
    if (change && old > 0 && this.gear > 0) {
      this.lock = g.lockout;
      this.shift = g.duration;
    }
    const throttle = this.gear < 0 ? input.brake : input.accelerate;
    const demand = car.boosting ? 1 : throttle ? .85 : .04;
    this.load += (demand * (1 - this.shift/g.duration) - this.load) * (1 - Math.exp(-22*dt));
    const idle = g.idle + 27*Math.sin(this.time*7) + 16*Math.sin(this.time*11);
    const coupled = wheel * (this.gear < 0 ? g.reverse : g.ratios[this.gear]);
    const target = Math.min(8000, Math.max(idle + this.load*1150, coupled + this.load*230));
    this.rpm += (target - this.rpm) * (1 - Math.exp(-dt * (this.shift ? 18 : 11)));
    return old > 0 && this.gear > 0 ? change : 0;
  }
}
