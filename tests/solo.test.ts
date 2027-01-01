import test from 'node:test';
import assert from 'node:assert/strict';
import { Driver } from '../src/driver.ts';
import { CONFIG } from '../src/config.ts';
import { gateCount, type Direction } from '../src/course.ts';
import { Solo, personalBest } from '../src/solo.ts';
import { createCar } from '../src/physics.ts';
import { spawnAt } from '../src/track.ts';
import { nitroJets } from '../src/nitro.ts';
import { Group } from 'three';

function setup(direction:Direction, evening=false) {
  const events=new EventTarget();
  Object.assign(globalThis,{window:events});
  const driver=new Driver(), trial=new Solo(1,evening,direction);
  const safeT=trial.progress.safe;
  const car=Object.assign(createCar(),spawnAt(safeT),{safeT});
  if(direction<0) car.yaw+=Math.PI;
  driver.start('solo',car);
  driver.keyboard.setEnabled(true);
  const press=(code:string)=>events.dispatchEvent(Object.assign(new Event('keydown'),{code}));
  return {trial,driver,press,car};
}

for(const dir of [1,-1] as const){
  test('solo countdown locks movement and recovery respects direction '+dir,()=>{
    const {trial,driver,press,car}=setup(dir);
    const z=car.z;
    press('ArrowUp');
    for(let i=0;i<Math.round(3/CONFIG.step);i++) trial.step(driver);
    assert.equal(trial.time,0);
    assert.equal(car.z,z);
    for(let i=0;i<180;i++) trial.step(driver);
    assert.equal(trial.progress.next,1);
    press('KeyR');
    assert.ok(trial.step(driver));
    assert.ok(Math.cos(car.yaw)*dir>0);
    assert.equal(trial.progress.laps,0);
  });
}

test('solo best is shared across direction and light, scoped to distance and frozen at finish',()=>{
  function complete(dir:Direction,ticks:number){
    const {driver,trial,car}=setup(dir,dir<0);
    trial.grid=0;
    trial.ticks=ticks;
    trial.progress.next=gateCount;
    Object.assign(car,{x:150,z:-dir*.01,vz:10*dir,yaw:dir===1?0:Math.PI});
    trial.step(driver);
    assert.ok(trial.progress.finished);
    const time=trial.time;
    trial.step(driver);
    assert.equal(trial.time,time);
    return trial;
  }
  const first=complete(1,9000);
  assert.ok(first.record);
  const slower=complete(-1,9500);
  assert.equal(slower.best,first.time);
  assert.equal(slower.record,false);
  const faster=complete(-1,8000);
  assert.equal(personalBest(1),faster.time);
  assert.equal(personalBest(2),Infinity);
});

test('both exhaust jets switch together and stay independent between cars',()=>{
  const a=new Group(),b=new Group();
  const left=nitroJets(a),right=nitroJets(b);
  left(true,.02);right(false,.02);
  const jets=a.children[0].children[0];
  assert.equal(jets.children.length,2);
  assert.equal(jets.visible,true);
  assert.equal(b.children[0].children[0].visible,false);
  left(false,.02);
  assert.equal(jets.visible,false);
});

for(const dir of [1,-1] as const){
  test('solo finish cruises beyond a minute with frozen timing and no driver input '+dir,()=>{
    const {trial,driver,car,press}=setup(dir);
    trial.grid=0;
    trial.ticks=12000;
    trial.progress.next=gateCount;
    Object.assign(car,{x:150,z:-dir*.01,vz:14*dir,yaw:dir===1?0:Math.PI});
    trial.step(driver);
    const result=[trial.time,trial.progress.best,trial.best,car.xp,car.charge];
    press('KeyR');press('KeyS');press('KeyE');
    for(let i=0;i<65/CONFIG.step;i++){
      trial.step(driver);
      if(i===120) assert.ok(car.z*dir>10);
    }
    assert.ok(trial.shotTime>=65);
    assert.equal(trial.progress.laps,1);
    assert.deepEqual([trial.time,trial.progress.best,trial.best,car.xp,car.charge],result);
  });
}

import { loadLook, saveLook, soloPaints } from '../src/soloLook.ts';

test('solo menu restores each finish and lighting choice independently of race settings',()=>{
  const data=new Map<string,string>();
  const store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)} as Storage;
  assert.deepEqual(loadLook(true,store),{paint:-1,evening:true});
  for(let paint=-1;paint<soloPaints.length-1;paint++){
    for(const evening of [false,true]){
      saveLook({paint,evening},store);
      assert.deepEqual(loadLook(!evening,store),{paint,evening});
    }
  }
  assert.equal(data.size,1);
});

test('missing paint, corrupt and disabled storage keep the menu usable',()=>{
  const invalid={getItem:()=>'{"livery":"unknown","evening":true}'} as unknown as Storage;
  assert.deepEqual(loadLook(false,invalid),{paint:-1,evening:true});
  const blocked={getItem:()=>{throw Error()},setItem:()=>{throw Error()}} as unknown as Storage;
  assert.deepEqual(loadLook(false,blocked),{paint:-1,evening:false});
  assert.doesNotThrow(()=>saveLook({paint:3,evening:true},blocked));
});

test('solo boost accepts Return and keypad Enter interchangeably with E',()=>{
  for(const code of ['Enter','NumpadEnter']){
    const {driver,press,car}=setup(1);
    car.vz=14;
    car.charge=60;
    press(code);
    driver.tick();
    assert.ok(driver.input.boost && car.boosting);
    press(code);
    driver.tick();
    assert.ok(car.boosting);
    window.dispatchEvent(Object.assign(new Event('keyup'),{code}));
    driver.tick();
    assert.ok(car.boosting && !driver.input.boost);
    const reserve=car.charge;
    press('KeyE');
    driver.tick();
    assert.ok(!car.boosting);
    assert.equal(car.charge,reserve);
  }
});

for(const dir of [1,-1] as const){
  test('solo Perfect Launch uses a fresh accelerator press around GO '+dir,()=>{
    function run(offset:number){
      const {trial,driver,press,car}=setup(dir);
      car.charge=40;
      const start=trial.grid;
      let launches=0;
      for(let tick=0;tick<start+45;tick++){
        if(tick===start+offset) press(dir===1?'KeyW':'ArrowUp');
        trial.step(driver);
        if(trial.launched) launches++;
      }
      assert.equal(car.charge,40);
      assert.equal(trial.progress.burst,0);
      assert.equal(launches,Number(trial.progress.perfect>0));
      return {launches,speed:Math.hypot(car.vx,car.vz)};
    }
    const early=run(-120);
    assert.equal(early.launches,0);
    assert.equal(run(15).launches,0);
    assert.equal(run(-14).launches,1);
    assert.equal(run(14).launches,1);
    assert.ok(run(0).speed>early.speed+3);
  });
}
