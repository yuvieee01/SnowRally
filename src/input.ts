import type { Actions } from './physics.ts';

const codes = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft', 'KeyE', 'KeyR']);
export class Keyboard {
  private keys = new Set<string>();
  private resetPressed = false;
  private down = (e: KeyboardEvent) => {
    if (!codes.has(e.code)) return;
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
  clear() { this.keys.clear(); this.resetPressed = false; }
  read(): Actions {
    const reset = this.resetPressed;
    this.resetPressed = false;
    return {
      accelerate: this.keys.has('KeyW'), brake: this.keys.has('KeyS'),
      left: this.keys.has('KeyA'), right: this.keys.has('KeyD'),
      drift: this.keys.has('ShiftLeft'), boost: this.keys.has('KeyE'), reset,
    };
  }
  dispose() {
    window.removeEventListener('keydown', this.down);
    window.removeEventListener('keyup', this.up);
    window.removeEventListener('blur', this.blur);
  }
}
