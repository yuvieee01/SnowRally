import { CONFIG } from '../src/config.ts';
import { createCar, speed, stepCar, type Actions } from '../src/physics.ts';

const idle: Actions = { accelerate: false, brake: false, left: false, right: false, drift: false, boost: false, reset: false };
const car = createCar();
car.yaw = 0;
const origin = { x: car.x, z: car.z };
// Isolate the straight snow model from the finite circuit and its boundaries.
function tick(input: Partial<Actions>) {
  stepCar(car, { ...idle, ...input }, CONFIG.step);
  const distance = Math.hypot(car.x - origin.x, car.z - origin.z);
  car.x = origin.x; car.z = origin.z;
  return distance;
}
let t60 = 0, t100 = 0, top = 0, distance = 0;
for (let i = 1; i <= 1200; i++) {
  distance += tick({ accelerate: true });
  const kmh = speed(car) * 3.6;
  if (!t60 && kmh >= 60) t60 = i * CONFIG.step;
  if (!t100 && kmh >= 100) t100 = i * CONFIG.step;
  if (!top && speed(car) >= CONFIG.maxSpeed - 1e-6) top = i * CONFIG.step;
}
const maximum = speed(car) * 3.6;
car.vx = 0; car.vz = 100 / 3.6;
let brakingDistance = 0, brakingSteps = 0;
while (speed(car) > 0.05 && brakingSteps < 600) {
  brakingDistance += tick({ brake: true }); brakingSteps++;
}
console.log(JSON.stringify({
  zeroTo60Seconds: +t60.toFixed(3), zeroTo100Seconds: +t100.toFixed(3),
  maxKmh: +maximum.toFixed(1), timeToMaxSeconds: +top.toFixed(3),
  tenSecondDistanceMetres: +distance.toFixed(2),
  brakingFrom100Seconds: +(brakingSteps * CONFIG.step).toFixed(3),
  brakingFrom100Metres: +brakingDistance.toFixed(2),
}, null, 2));
