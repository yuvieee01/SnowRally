import { CONFIG } from './config.ts';
import { Keyboard, type KeyScheme } from './input.ts';
import { createCar, stepCar, type Actions } from './physics.ts';
import { Transmission } from './transmission.ts';
import { interpolateCar } from './interpolation.ts';

const STEERING = 2;
export const neutral: Actions = {
  accelerate: false, brake: false, left: false, right: false, drift: false, boost: false, reset: false,
};

// A fixed tick advances each driver exactly once, irrespective of camera count.
export class Driver {
  readonly keyboard = new Keyboard();
  car = createCar();
  previous = { ...this.car };
  input = neutral;
  box = new Transmission();
  shift = 0;

  start(scheme: KeyScheme, car = createCar()) {
    this.keyboard.scheme = scheme;
    this.keyboard.clear();
    this.car = car;
    const offset = scheme === 'solo' ? 0 : scheme === 'wasd' ? 1.72 : -1.72;
    car.x += offset * Math.cos(car.yaw);
    car.z -= offset * Math.sin(car.yaw);
    this.resetFeedback();
  }
  private resetFeedback() {
    this.previous = { ...this.car };
    this.input = neutral;
    this.keyboard.drift.reset();
    this.box = new Transmission();
    this.shift = 0;
  }
  tick() {
    const car = this.car;
    this.input = this.keyboard.read(car, CONFIG.step);
    this.previous = { ...car };
    stepCar(car, this.input, CONFIG.step, STEERING);
    const recovered = this.input.reset || (this.previous.damage > 0 && !car.damage);
    if (recovered) this.resetFeedback();
    this.shift = this.box.update(car, this.input, CONFIG.step) || this.shift;
    return recovered;
  }
  pose(alpha: number) { return interpolateCar(this.previous, this.car, alpha); }
}
