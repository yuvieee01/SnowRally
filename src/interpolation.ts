import type { Car } from './physics.ts';

export function interpolateCar(previous: Car, current: Car, alpha: number): Car {
  const t = Math.max(0, Math.min(1, alpha));
  const mix = (a: number, b: number) => a + (b - a) * t;
  const angle = Math.atan2(Math.sin(current.yaw - previous.yaw), Math.cos(current.yaw - previous.yaw));
  return {
    ...current,
    x: mix(previous.x, current.x), z: mix(previous.z, current.z),
    yaw: previous.yaw + angle * t,
    vx: mix(previous.vx, current.vx), vz: mix(previous.vz, current.vz),
    steering: mix(previous.steering, current.steering),
    assist: mix(previous.assist, current.assist), yawRate: mix(previous.yawRate, current.yawRate),
    driftBlend: mix(previous.driftBlend, current.driftBlend),
  };
}
