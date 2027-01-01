import { CONFIG } from './config.ts';
import { LaunchProgress } from './race.ts';
import { type Direction } from './course.ts';
import { recover } from './physics.ts';
import { finishDrive } from './finishDrive.ts';
import { neutral, type Driver } from './driver.ts';

const memory = new Map<string,number>();
function key(laps:number) {
  return 'sr-pine-v1-'+laps;
}
export function personalBest(laps:number) {
  const id=key(laps);
  let best=memory.get(id) ?? Infinity;
  try {
    const saved=Number(localStorage.getItem(id));
    if(saved>0) best=Math.min(best,saved);
  } catch { /* Local storage is optional. */ }
  return best;
}

export class Solo {
  readonly progress=new LaunchProgress();
  launched=false;
  readonly direction:Direction;
  get label(){ return this.direction===1?'Clockwise':'Anticlockwise'; }
  readonly laps:number;
  readonly evening:boolean;
  best:number;
  record=false;
  grid=Math.round(3/CONFIG.step);
  ticks=0;
  private cruiseTicks=0;
  get shotTime(){ return this.cruiseTicks*CONFIG.step; }
  get count(){ return Math.ceil(this.grid*CONFIG.step); }
  get time(){ return this.progress.finish ?? this.ticks*CONFIG.step; }

  constructor(laps:number, evening:boolean, direction:Direction){
    this.direction=direction;
    this.laps=laps;
    this.evening=evening;
    this.best=personalBest(laps);
    this.progress.safe=-4*direction/141;
  }

  step(driver:Driver){
    const p=this.progress;
    this.launched=false;
    if(p.finished){
      // Only presentation advances while the results menu is open.
      finishDrive(driver,this.direction);
      this.cruiseTicks++;
      return false;
    }
    if(this.grid){
      p.rev(driver,this.grid);
      this.grid--;
      return false;
    }
    this.launched=p.tryLaunch(driver,this.ticks,true);
    let reset=!!driver.tick(p.launch ? {
      damage:true, pushing:false, race:{launch:true,assist:0,nitro:true,finished:false}
    } : undefined);
    if(p.burst) p.burst--;
    if(!reset){
      const safe=p.advance(driver.previous,driver.car,this.direction,this.laps,this.time);
      if(safe!==undefined){
        driver.car.safeT=safe;
        recover(driver.car);
        reset=true;
      }
    }
    if(reset){
      if(this.direction<0) driver.car.yaw+=Math.PI;
      driver.resetFeedback();
      p.burst=p.perfect=0;
      p.pressed=false;
      this.launched=false;
      p.away=p.wrong=0;
      p.missed=false;
    }
    this.ticks++;
    if(p.finished){
      driver.keyboard.setEnabled(false);
      driver.keyboard.drift.reset();
      driver.input=neutral;
      driver.car.boosting=driver.car.boostHeld=driver.car.drift=false;
      driver.car.driftSide=0;
      this.best=personalBest(this.laps);
      if(this.time<this.best){
        this.record=true;
        this.best=this.time;
        const id=key(this.laps);
        memory.set(id,this.time);
        try { localStorage.setItem(id,String(this.time)); } catch { /* Retain in memory. */ }
      }
    }
    return reset;
  }
}
