import { CONFIG } from './config.ts';
import type { Direction } from './course.ts';
import { neutral, type Driver } from './driver.ts';
import { speed } from './physics.ts';
import { nearest } from './track.ts';

const cruiseMps = 19;
const approachMps = 4;

// Presentation-only travel after classification. Follow the local tangent and
// gradually come in from the crossing lane without touching scoring or physics.
export function finishDrive(driver: Driver, direction: Direction) {
  const { car } = driver;
  driver.previous = { ...car };
  const dt = CONFIG.step;
  const road = nearest(car.x, car.z);
  const dx = direction * road.direction.x, dz = direction * road.direction.z;
  const offset = (car.x-road.x)*dz - (car.z-road.z)*dx;
  const before = speed(car);
  const pace = before + Math.max(-7*dt, Math.min(5*dt, cruiseMps-before));
  const inward = Math.min(approachMps, pace*.32) * Math.tanh(offset/5);
  const along = Math.sqrt(pace*pace - inward*inward);
  car.vx = along*dx - inward*dz;
  car.vz = along*dz + inward*dx;
  car.x += car.vx*dt;
  car.z += car.vz*dt;
  car.surface = road.surface;

  const delta = Math.atan2(car.vx, car.vz) - car.yaw;
  const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
  car.yawRate = Math.max(-2, Math.min(2, angle*10));
  car.yaw += car.yawRate*dt;
  car.slip = angle - car.yawRate*dt;
  car.lateralAcceleration = Math.max(-10, Math.min(10, pace*car.yawRate));
  const steer = Math.atan(CONFIG.wheelbase*car.yawRate / Math.max(8,pace));
  car.steering += (steer-car.steering)*8*dt;
  car.assist = 0;
  car.driftBlend *= 1-6*dt;
  driver.input = { ...neutral, accelerate: before <= cruiseMps, brake: before > cruiseMps+2 };
  driver.shift = driver.box.update(car, driver.input, dt) || driver.shift;
}
