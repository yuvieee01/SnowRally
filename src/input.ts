import type { Car, Actions } from './physics.ts';

export type KeyScheme = 'solo' | 'wasd' | 'arrows';
const left = ['KeyW','KeyS','KeyA','KeyD','ShiftLeft','KeyE','KeyR'];
const right = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftRight','Enter','Backspace'];
const bindings = {
  solo: new Set([...left, ...right.filter(code => code !== 'Backspace'), 'NumpadEnter']),
  wasd: new Set(left),
  arrows: new Set(right),
};
export function isGuide(e: KeyboardEvent) {
  return e.code === 'Slash' || e.key === '?' || e.key === '/';
}
export function isTyping(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null;
  return target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? '');
}

export function actionsForKeys(keys: ReadonlySet<string>, scheme: KeyScheme, reset: boolean): Actions {
  const pressed = (letter: string, arrow: string) =>
    (scheme !== 'arrows' && keys.has(letter)) || (scheme !== 'wasd' && keys.has(arrow));
  return {
    accelerate: pressed('KeyW', 'ArrowUp'),
    brake: pressed('KeyS', 'ArrowDown'),
    left: pressed('KeyA', 'ArrowLeft'),
    right: pressed('KeyD', 'ArrowRight'),
    drift: pressed('ShiftLeft', 'ShiftRight'),
    boost: pressed('KeyE', 'Enter') || (scheme === 'solo' && keys.has('NumpadEnter')), reset,
  };
}

// Steering and slip in radians, yaw rate in rad/s, dwell in simulation seconds.
const recovery = { steering: Math.PI / 60, slip: .075, yawRate: .19, dwell: .3 };

export class DriftToggle {
  phase: 'off' | 'armed' | 'drifting' | 'recovering' = 'off';
  private stable = 0;
  private corrected = false;
  get enabled() { return this.phase !== 'off'; }
  reset() { this.phase = 'off'; this.stable = 0; this.corrected = false; }
  toggle() {
    if (this.enabled) this.reset();
    else this.phase = 'armed';
  }
  request(car: Car, input: Actions, dt: number) {
    if (!this.enabled) return false;
    if (car.drift) this.phase = 'drifting';
    if (this.phase === 'armed') return true;
    if (Math.hypot(car.vx, car.vz) < .5) { this.reset(); return false; }
    const steer = Number(input.left) - Number(input.right);
    if (steer) {
      this.corrected = steer * car.driftSide < 0;
      this.stable = 0;
      this.phase = 'drifting';
      return true;
    }
    // A latched slide targets nonzero slip. Let the existing exit forces
    // work after correction, retaining the latch for a linked turn.
    if (this.corrected || !car.driftSide) this.phase = 'recovering';
    if (this.phase !== 'recovering') return true;
    const settled = Math.abs(car.steering + car.assist) < recovery.steering &&
      Math.abs(car.slip) < recovery.slip && Math.abs(car.yawRate) < recovery.yawRate;
    this.stable = settled ? this.stable + dt : 0;
    if (this.stable >= recovery.dwell) this.reset();
    return false;
  }
}

export class Keyboard {
  readonly drift = new DriftToggle();
  private bursts = 0;
  private throttleEdge = false;
  takeThrottlePress() {
    const edge = this.throttleEdge;
    this.throttleEdge = false;
    return edge;
  }
  gridInput() {
    this.pendingShift = false;
    this.bursts = 0;
    this.resetPressed = false;
    return actionsForKeys(this.keys, this.scheme, false);
  }
  scheme: KeyScheme = 'solo';
  private enabled = false;
  private keys = new Set<string>();
  private resetPressed = false;
  private down = (e: KeyboardEvent) => {
    if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey || isTyping(e)) return;
    if (isGuide(e)) {
      this.pendingShift = false;
      return;
    }
    if (!bindings[this.scheme].has(e.code)) return;
    e.preventDefault();
    this.syncShift(e);
    if (e.repeat || this.keys.has(e.code)) return;
    if (e.code.startsWith('Shift') && !this.keys.has('ShiftLeft') && !this.keys.has('ShiftRight')) this.pendingShift = true;
    if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'NumpadEnter') this.bursts++;
    if (e.code === 'KeyW' || e.code === 'ArrowUp') this.throttleEdge = true;
    this.keys.add(e.code);
    if (e.code === 'KeyR' || e.code === 'Backspace') this.resetPressed = true;
  };
  // Commit the tap on release so even a slow Shift+/ chord cannot arm drift.
  private pendingShift = false;
  private up = (e: KeyboardEvent) => {
    if (this.pendingShift && this.keys.has(e.code) && e.code.startsWith('Shift')) {
      this.pendingShift = false;
      this.drift.toggle();
    }
    this.syncShift(e);
    this.keys.delete(e.code);
  };
  // Windows omits the first keyup when both Shift keys were held, which would leave drift stuck on.
  private syncShift(e: KeyboardEvent) {
    if (!e.shiftKey) {
      if (this.pendingShift) this.drift.toggle();
      this.pendingShift = false;
      this.keys.delete('ShiftLeft');
      this.keys.delete('ShiftRight');
    }
  }
  private blur = () => this.clear();
  constructor() {
    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);
    window.addEventListener('blur', this.blur);
  }
  setEnabled(enabled: boolean) { this.enabled = enabled; this.clear(); }
  clear() { this.throttleEdge = false; this.pendingShift = false; this.bursts = 0; this.keys.clear(); this.resetPressed = false; }
  read(car: Car, dt: number): Actions {
    const reset = this.resetPressed;
    this.resetPressed = false;
    const input = actionsForKeys(this.keys, this.scheme, reset);
    if (reset) { this.pendingShift = false; this.drift.reset(); this.bursts = 0; }
    input.drift = this.drift.request(car, input, dt);
    input.boostPressed = this.bursts % 2 === 1;
    this.bursts = 0;
    return input;
  }
  dispose() {
    window.removeEventListener('keydown', this.down);
    window.removeEventListener('keyup', this.up);
    window.removeEventListener('blur', this.blur);
  }
}
