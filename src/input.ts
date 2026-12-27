import type { Actions } from './physics.ts';

export type KeyScheme = 'wasd' | 'arrows';
const codes = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyE', 'KeyR']);

export function actionsForKeys(keys: ReadonlySet<string>, scheme: KeyScheme, reset: boolean): Actions {
  const arrows = scheme === 'arrows';
  return {
    accelerate: keys.has(arrows ? 'ArrowUp' : 'KeyW'),
    brake: keys.has(arrows ? 'ArrowDown' : 'KeyS'),
    left: keys.has(arrows ? 'ArrowLeft' : 'KeyA'),
    right: keys.has(arrows ? 'ArrowRight' : 'KeyD'),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    boost: keys.has('KeyE'), reset,
  };
}

export class Keyboard {
  scheme: KeyScheme = 'wasd';
  private enabled = false;
  private keys = new Set<string>();
  private resetPressed = false;
  private down = (e: KeyboardEvent) => {
    if (!this.enabled || !codes.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    this.keys.add(e.code);
    if (e.code === 'KeyR' && !e.repeat) this.resetPressed = true;
  };
  private up = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  private blur = () => this.clear();
  constructor() {
    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);
    window.addEventListener('blur', this.blur);
  }
  setEnabled(enabled: boolean) { this.enabled = enabled; this.clear(); }
  clear() { this.keys.clear(); this.resetPressed = false; }
  read(): Actions {
    const reset = this.resetPressed;
    this.resetPressed = false;
    return actionsForKeys(this.keys, this.scheme, reset);
  }
  dispose() {
    window.removeEventListener('keydown', this.down);
    window.removeEventListener('keyup', this.up);
    window.removeEventListener('blur', this.blur);
  }
}
