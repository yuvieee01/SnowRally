import { CONFIG } from './config.ts';
import type { Direction, Progress } from './course.ts';

export class RaceMetrics {
  boosts = 0;
  damage = 0;
  resets = 0;
  top = 0;
  longest = 0;
  private sliding = 0;

  // Sample before the contact solver can transfer momentum or relocate a car.
  sample(speed: number, drifting: boolean) {
    if (speed <= CONFIG.boostSpeed + .01) this.top = Math.max(this.top, speed);
    this.sliding = drifting ? this.sliding + 1 : 0;
    this.longest = Math.max(this.longest, this.sliding * CONFIG.step);
  }
  recover(manual: boolean) {
    this.sliding = 0;
    if (manual) this.resets++;
  }
  freeze(p: Progress, xp: number) {
    const { top, longest, boosts, damage, resets } = this;
    return Object.freeze({ position:p.position, finish:p.finish, dnf:p.dnf, best:p.best,
      xp:Math.floor(xp), top:Math.round(top*3.6), longest, boosts, damage, resets });
  }
}
export type Standing = ReturnType<RaceMetrics['freeze']>;
export type Classification = Readonly<{ direction:Direction; rows:readonly Standing[] }>;

const key = 'sr-session-pine-v1';
function empty() { return { wins:[0,0], clockwise:[0,0], anticlockwise:[0,0] }; }

// Player slots are stable even if display names or cars change. Zero means no valid lap.
export class Session {
  private awarded = new WeakSet<Classification>();
  private storage?: Storage;
  scores = empty();
  constructor(storage?: Storage) {
    try {
      this.storage = storage ?? sessionStorage;
      const data = JSON.parse(this.storage.getItem(key) ?? 'null');
      if (!data) return;
      for (const k of Object.keys(this.scores) as (keyof typeof this.scores)[]) {
        const pair = data[k];
        if (Array.isArray(pair) && pair.length===2 && pair.every(v=>Number.isFinite(v) && v>=0 && (k!=='wins'||Number.isSafeInteger(v)))) {
          this.scores[k] = pair;
        }
      }
    } catch { /* Storage may be disabled. */ }
  }
  records(direction:Direction) {
    return direction===1 ? this.scores.clockwise : this.scores.anticlockwise;
  }
  private save() {
    try { this.storage?.setItem(key,JSON.stringify(this.scores)); } catch { /* Keep in memory. */ }
  }
  award(result?: Classification) {
    if (!result || this.awarded.has(result)) return;
    this.awarded.add(result);
    const records = this.records(result.direction);
    result.rows.forEach((row,i)=>{
      if (row.position===1 && !row.dnf) this.scores.wins[i]++;
      if (Number.isFinite(row.best) && (!records[i] || row.best<records[i])) records[i]=row.best;
    });
    this.save();
  }
  reset() {
    this.scores = empty();
    this.save();
  }
}
