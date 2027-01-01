import { RaceMetrics, type Classification, type Standing } from './results.ts';
import { CONFIG } from './config.ts';
import { Progress, type Direction } from './course.ts';
import { neutral, type Driver } from './driver.ts';
import { finishDrive } from './finishDrive.ts';
import { Interaction } from './interaction.ts';
import { createCar } from './physics.ts';
import { spawnAt } from './track.ts';

export const lapChoices = [1,2,3,5,10];
export const defaults = { laps: 3, collisions: true, damage: true, nitro: true, catchUp: false };
const hz = Math.round(1/CONFIG.step);
export const launchWindowSeconds = .12;
const launchWindow = Math.round(launchWindowSeconds*hz);
const launchTicks = Math.round(.05*CONFIG.boostCapacity/24*hz);

export class LaunchProgress extends Progress {
  pressed = false;
  burst = 0;
  perfect = 0;
  get launch() { return this.burst > 0; }

  rev(driver:Driver, grid:number, locked=false){
    const pressed=driver.keyboard.takeThrottlePress();
    const input=driver.keyboard.gridInput();
    if(locked) return;
    if(pressed && grid<=launchWindow) this.pressed=true;
    driver.keyboard.drift.reset();
    driver.input={...neutral,accelerate:input.accelerate,brake:input.brake};
    driver.box.load+=(Number(input.accelerate)-driver.box.load)*.08;
    driver.box.rpm+=(980+driver.box.load*5400-driver.box.rpm)*.1;
  }

  tryLaunch(driver:Driver,ticks:number,allowed:boolean){
    const edge=driver.keyboard.takeThrottlePress();
    if(this.perfect) this.perfect--;
    if(!allowed || this.perfect || ticks>launchWindow || !(edge || this.pressed)) return false;
    this.burst=launchTicks;
    this.perfect=hz*1.3;
    return true;
  }
}

class Racer extends LaunchProgress {
  metrics = new RaceMetrics();
  result?: Standing;
  nitro = true;
  assist = 0;
}

export class Race {
  classification?: Classification;
  players = [new Racer(), new Racer()];
  drivers: Driver[];
  interaction: Interaction;
  settings: typeof defaults;
  direction: Direction;
  grid = 3*hz;
  resuming = false;
  ticks = 0;
  // The broadcast clock runs after classification without extending race time.
  private broadcastTicks = 0;
  shotTime(i:number) {
    const p=this.players[i];
    return this.broadcastTicks*CONFIG.step + (p.finish === undefined ? 0 : this.time-p.finish);
  }
  deadline = Infinity;
  go = 0;
  launched = false;
  allowLaunch = true;
  get time() { return this.ticks * CONFIG.step; }
  get complete() { return this.players.every(p => p.finished); }
  get count() { return Math.ceil(this.grid/hz); }
  get label() { return this.direction === 1 ? 'Clockwise' : 'Anticlockwise'; }

  constructor(drivers: Driver[], settings = defaults, direction: Direction, front = 0) {
    this.drivers = drivers;
    this.settings = settings;
    this.direction = direction;
    this.interaction = new Interaction(settings);
    this.interaction.reverse = direction < 0;
    this.players.forEach((p,i) => {
      p.nitro = settings.nitro;
      p.position = i === front ? 1 : 2;
      p.progress = i === front ? -4 : -10;
      // At the grid, dz/dt = 105 + 3*12 metres per radian.
      p.safe = direction*p.progress/141;
      const car = Object.assign(createCar(), spawnAt(p.safe), {safeT:p.safe});
      if (direction < 0) car.yaw += Math.PI;
      drivers[i].start(i ? 'arrows' : 'wasd', car);
    });
  }

  resume() {
    for (const driver of this.drivers) driver.previous = {...driver.car};
    this.grid = 3*hz;
    this.resuming = true;
    this.allowLaunch = false;
    this.go = 0;
  }

  step() {
    if (this.complete) {
      this.broadcastTicks++;
      for (const driver of this.drivers) finishDrive(driver,this.direction);
      return 0;
    }
    this.launched = false;
    const pair = this.interaction;
    pair.recovered.fill(false);
    if (this.grid) {
      this.drivers.forEach((d,i) => {
        this.players[i].rev(d,this.grid,this.resuming || this.players[i].finished);
      });
      if (--this.grid === 0) {
        this.go = Math.round(.65*hz);
        this.resuming = false;
      }
      return 0;
    }
    if (this.go) this.go--;
    this.players.forEach((p,i) => {
      const d = this.drivers[i];
      if (p.finished) return finishDrive(d, this.direction);
      if(p.tryLaunch(d,this.ticks,this.allowLaunch && p.nitro)) this.launched=true;
      d.car.safeT = p.safe;
      const gap = this.players[1-i].progress - p.progress;
      const eligible = this.settings.catchUp && !p.missed && !p.wrong && !pair.ghost[i] && gap > 10;
      const target = eligible ? Math.min(1,(gap-10)/65) : 0;
      p.assist = eligible ? p.assist + (target-p.assist)*.025 : 0;
    });
    const hit = pair.step(this.drivers[0], this.drivers[1], this.players);
    this.players.forEach((p,i) => {
      if (p.finished) return;
      const d = this.drivers[i];
      if (p.burst) p.burst--;
      if (!pair.recovered[i]) {
        const reset = p.advance(d.previous, d.car, this.direction, this.settings.laps, this.time, this.deadline);
        if (reset !== undefined) {
          const other = this.players[1-i].finished ? undefined : this.drivers[1-i].car;
          pair.recoverDriver(d,other,i,reset);
        }
      }
      if (pair.recovered[i]) {
        p.metrics.recover(false);
        p.wrong = p.away = p.assist = p.burst = p.perfect = 0;
        p.missed = p.pressed = false;
      }
      if (p.finish !== undefined) {
        this.deadline = Math.min(this.deadline,p.finish + 30);
        d.keyboard.setEnabled(false);
        d.keyboard.drift.reset();
        d.input = neutral;
        d.car.boosting = d.car.boostHeld = d.car.drift = false;
        d.car.driftSide = 0;
      }
    });
    this.ticks++;
    for (const [i,p] of this.players.entries()) {
      if (!p.finished && this.time >= this.deadline) {
        p.dnf = true;
        const driver=this.drivers[i];
        driver.keyboard.setEnabled(false);
        driver.keyboard.drift.reset();
        driver.input=neutral;
        driver.car.boosting=driver.car.boostHeld=driver.car.drift=false;
        driver.car.driftSide=0;
      }
    }
    // Compare both swept times before awarding a same-tick finish. Exact ties go to P1.
    const [a,b] = this.players;
    let first = a.progress >= b.progress;
    if (a.laps !== b.laps) first = a.laps > b.laps;
    else if (a.next !== b.next) first = a.next > b.next;
    if (a.finished || b.finished) first = (a.finish ?? Infinity) <= (b.finish ?? Infinity);
    a.position = first ? 1 : 2;
    b.position = 3-a.position;
    if (Number.isFinite(this.deadline)) {
      this.players.forEach((p,i)=>{
        if (p.finished && !p.result) p.result=p.metrics.freeze(p,this.drivers[i].car.xp);
      });
      if (this.complete) this.classification = Object.freeze({
        direction:this.direction, rows:Object.freeze([a.result!,b.result!])
      });
    }
    return hit;
  }
}
