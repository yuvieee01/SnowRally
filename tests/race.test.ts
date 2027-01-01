import test from 'node:test';
import assert from 'node:assert/strict';
import { Driver, neutral } from '../src/driver.ts';
import { Race, defaults, lapChoices } from '../src/race.ts';
import { Progress, crossing, gateCount, type Direction } from '../src/course.ts';
import { contact } from '../src/interaction.ts';
import { center, nearest, tangent, TAU } from '../src/track.ts';
import { CONFIG } from '../src/config.ts';
import { createCar, speed, stepCar } from '../src/physics.ts';

function setup(direction: Direction = 1, options: Partial<typeof defaults> = {}) {
  const events = new EventTarget();
  Object.assign(globalThis, { window:events });
  const drivers = [new Driver(), new Driver()];
  const race = new Race(drivers,{...defaults,laps:1,...options},direction);
  for (const d of drivers) d.keyboard.setEnabled(true);
  const key = (code:string, down=true) => events.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup'),{code}));
  function run(n:number) { while (n--) race.step(); }
  return { race, key, run, drivers, a:drivers[0].car, b:drivers[1].car };
}

for (const dir of [1,-1] as const) {
  test('grid, independent revs, synchronized release and perfect launch '+dir, () => {
    const {race,key,run,a,b,drivers} = setup(dir);
    assert.ok(!contact(a,b) && nearest(a.x,a.z).distance < 2);
    assert.ok(dir*a.z < 0 && dir*b.z < dir*a.z && Math.cos(b.yaw)*dir > .95);
    key('KeyW'); run(350);
    assert.ok(drivers[0].box.rpm > 5000 && drivers[1].box.rpm < 1100);
    key('ArrowUp'); run(10);
    assert.ok(!speed(a) && !speed(b) && !race.time);
    b.charge = 60;
    run(25);
    assert.ok(speed(b)>speed(a)+3 && !race.players[0].perfect && race.players[1].perfect);
    assert.equal(b.charge,60);
    assert.equal(race.players[1].burst,0);
    run(180);
    assert.ok(race.players.every(p=>p.next===1 && p.laps===0));
    key('KeyR'); run(1);
    assert.ok(Math.cos(a.yaw)*dir > .9 && race.interaction.ghost[0]);
    assert.equal(race.players[0].next,1);
  });

  test('all lap counts validate sequential crossings and finish seam '+dir,()=>{
    for (const laps of lapChoices) {
      const p = new Progress();
      const steps = 2400, point = (i:number)=>center(dir*(i-.5)*TAU/steps);
      for (let i=0;i<=steps*laps;i++) {
        p.advance(point(i),point(i+1),dir,laps,i*CONFIG.step);
        assert.equal(p.laps,Math.floor(i/steps));
        assert.ok(!p.warning);
      }
      assert.ok(Math.abs(p.finish! - (20*laps+CONFIG.step/2))<.00001);
      assert.ok(Math.abs(p.best - 20)<.005);
    }
  });

  test('drive a full circuit through the two real controllers '+dir,()=>{
    const {race,key,run,drivers} = setup(dir);
    run(360);
    const keys = new Set<string>();
    function hold(code:string,on:boolean) {
      if (on === keys.has(code)) return;
      key(code,on);
      if (on) keys.add(code); else keys.delete(code);
    }
    for (let frame=0; frame<6000 && !race.complete; frame++) {
      drivers.forEach(({car},i)=>{
        if (race.players[i].finished) return;
        const road = nearest(car.x,car.z);
        const target = center(road.t + dir*.105);
        const delta = Math.atan2(target.x-car.x,target.z-car.z)-car.yaw;
        const steer = Math.atan2(Math.sin(delta),Math.cos(delta)) - .16*car.yawRate;
        hold(i?'ArrowUp':'KeyW',speed(car)<(i?13:14));
        hold(i?'ArrowLeft':'KeyA',steer>.015);
        hold(i?'ArrowRight':'KeyD',steer<-.015);
      });
      run(2);
    }
    for (const p of race.players) assert.ok(p.finish && !p.dnf && p.laps===1);
  });
}

test('swept gates reject backward, outside, skipped and repeated start crossings',()=>{
  const before={x:150,z:-.3}, after={x:150,z:.1};
  assert.ok(Math.abs(crossing(before,after,0,1)!-.75)<1e-9);
  assert.equal(crossing(after,before,0,1),undefined);
  const p=new Progress();
  p.advance(before,after,1,1,0);
  p.advance(after,before,1,1,1);
  p.advance(before,after,1,1,2);
  assert.equal(p.next,1); assert.equal(p.laps,0);
  p.advance(center(.52),center(.53),1,1,3);
  assert.equal(p.warning,'MISSED CHECKPOINT'); assert.equal(p.next,1);
  assert.equal(crossing({x:164,z:-.1},{x:164,z:.1},0,1),undefined);
});

test('sustained wrong way and missing gates recover without awards or reset tax',()=>{
  for (const missed of [false,true]) {
    const {race,run,a}=setup(1,{collisions:false});
    run(360); a.xp=42; a.charge=40;
    Object.assign(a,{x:150,z:missed?1:-4,vz:missed?8:-8,yaw:0});
    // Simulate an already missed gate. The whole legal road now counts.
    run(50); assert.equal(race.players[0].wrong>1,false);
    run(110); assert.equal(race.players[0].warning,missed?'MISSED CHECKPOINT':'WRONG WAY');
    for (let i=0;i<400&&!race.interaction.ghost[0];i++) run(1);
    assert.ok(race.interaction.ghost[0] && !speed(a) && a.charge===40 && a.xp===42);
    assert.equal(race.players[0].next,0);
  }
});

test('resume freezes race, boost, recovery and positions and suppresses a new launch',()=>{
  const {race,key,run,a}=setup();
  run(361); a.charge=70; a.boosting=true;
  race.interaction.ghost[0]=180;
  const start={...a}, time=race.time, scores=structuredClone(race.players);
  race.resume();run(350);key('KeyW');run(10);
  assert.deepEqual(a,start);assert.equal(time,race.time);
  assert.deepEqual(structuredClone(race.players),scores);
  assert.equal(race.interaction.ghost[0],180);
  run(1); assert.ok(!race.launched && race.time>time);
});

test('nitro off blocks perfect starts, reserve spending and earning while keeping XP',()=>{
  const {run,key,race,a}=setup(1,{nitro:false});
  run(355);key('KeyW');run(12);
  assert.ok(!race.players[0].perfect);
  Object.assign(a,{vz:18,vx:5,yaw:0,charge:40});
  key('ShiftLeft');key('ShiftLeft',false);key('KeyE');run(1);
  assert.ok(!a.boosting && a.xp>0 && a.charge===40);
});

test('assistance requires validated trailing progress and affects speed and charge only',()=>{
  const {race,run}=setup(1,{catchUp:true});
  run(360);
  const [lead,tail]=race.players;
  lead.progress=80;tail.progress=0;
  run(1);assert.ok(tail.assist>0 && tail.assist<1 && lead.assist===0);
  tail.missed=true;run(1);assert.equal(tail.assist,0);
  function drive(assist:number, drift=false) {
    const car=Object.assign(createCar(),{vz:drift?16:38,vx:drift?5:0});
    stepCar(car,{...neutral,accelerate:true,drift},CONFIG.step,2,
      {damage:true,pushing:false,race:{assist,nitro:true,launch:false,finished:false}});
    return car;
  }
  assert.ok(drive(1).vz>drive(0).vz);
  const a=drive(0,true), b=drive(1,true);
  assert.ok(a.xp>0 && b.xp===a.xp && Math.abs(b.charge-a.charge*1.15)<1e-9);
});

test('same-tick order uses fractional finish times, ties favour P1',()=>{
  for (const tie of [true,false]) {
    const {race,run,a,b}=setup();
    run(360);
    race.players.forEach(p=>p.next=gateCount);
    Object.assign(a,{z:-.1,vz:24,yaw:0});Object.assign(b,{z:tie?-.1:-.03,vz:24,yaw:0});
    run(1); assert.ok(race.complete);
    assert.equal(race.players[0].position,tie?1:2);
  }
});

test('winner keeps driving and is non-solid, second driver has 30s then DNF without time',()=>{
  const {race,run,a,b,key}=setup();
  run(360);race.players[0].next=gateCount;
  Object.assign(a,{z:-.03,vz:20,yaw:0});run(1);
  const snapshot={...a};
  Object.assign(b,{x:a.x,z:a.z});key('KeyW');key('KeyR');run(3599);
  assert.ok(Math.hypot(a.x-snapshot.x,a.z-snapshot.z)>50);assert.equal(b.damage,0);assert.ok(!race.complete);
  run(1);assert.ok(race.complete && race.players[1].dnf && race.players[1].finish===undefined);
});

test('contact that stops reverse motion also clears the wrong-way warning',()=>{
  const {race,run,a}=setup();
  run(360);
  Object.assign(a,{x:150,z:-4,vz:-8,yaw:0});
  run(600);
  assert.ok(a.damage>0 && !speed(a));
  assert.equal(race.players[0].warning,'');
  assert.equal(race.interaction.ghost[0],0);
});

test('a missed gate can be retaken without counting a reverse crossing',()=>{
  const p = new Progress();
  p.advance({x:164,z:-.1},{x:164,z:.8},1,1,0);
  assert.ok(p.missed);
  p.advance({x:150,z:.8},{x:150,z:-.1},1,1,2);
  assert.equal(p.next,0);
  p.advance({x:150,z:-.1},{x:150,z:.3},1,1,3);
  assert.equal(p.next,1);
  assert.equal(p.laps,0);
  assert.ok(!p.missed);
});

test('position prioritizes a completed lap across the finish seam',()=>{
  const {race,a,b,run}=setup(1,{laps:2});
  run(360);
  race.players.forEach(p=>p.next=gateCount);
  Object.assign(a,{z:-.1,vz:23,yaw:0});Object.assign(b,{z:-4,vz:20,yaw:0});
  run(1);
  assert.equal(race.players[0].position,1);
  assert.equal(race.players[0].laps,1);
  assert.equal(race.players[1].position,2);
  assert.ok(!race.complete);
});

test('all legal shoulder crossings count on both sides of every gate in both directions',()=>{
  for (const dir of [1,-1] as const) for (const side of [-CONFIG.boundary,CONFIG.boundary]) {
    const p = new Progress();
    for (let i=0;i<=gateCount;i++) {
      const angle=dir*i*TAU/gateCount, c=center(angle), d=tangent(angle);
      const point=(m:number)=>({x:c.x+d.z*side+dir*m*d.x,z:c.z-d.x*side+dir*m*d.z});
      p.advance(point(-.16),point(-.01),dir,1,i);
      assert.equal(p.warning,'');
      p.advance(point(-.01),point(.16),dir,1,i+.1);
      assert.equal(p.warning,'');
      assert.equal(p.next,(i+1)%(gateCount+1));
    }
    assert.equal(p.laps,1);
  }
});

for (const direction of [1,-1] as const) for (const i of [0,1]) {
  test(`auto drive follows route ${direction} for P${i+1} without changing results`,()=>{
    const {race,run,drivers,key}=setup(direction);
    run(360);
    const p=race.players[i], car=drivers[i].car;
    p.next=gateCount;
    Object.assign(car,{x:150+10*direction,z:-.01*direction,vz:direction*(i?4:41),
      xp:42,damage:12,charge:50,boosting:true});
    run(1);
    assert.ok(p.finished && !car.boosting);
    const result={...p}, reserve=car.charge;
    for(const code of i?['ArrowDown','ArrowRight','Enter','Backspace']:['KeyS','KeyD','KeyE','KeyR']) key(code);
    for(let n=0;n<3599;n++){
      if(n===120){
        const paused={...car}, time=race.time;
        race.resume();run(360);
        assert.deepEqual(car,paused);assert.equal(race.time,time);
      }
      run(1);
      const road=nearest(car.x,car.z);
      assert.ok(road.distance<(n<600?11:1));
      assert.ok(direction*(road.direction.x*car.vx+road.direction.z*car.vz)>3);
    }
    assert.deepEqual({...p},result);
    assert.deepEqual([car.charge,car.xp,car.damage],[reserve,42,12]);
    assert.ok(!race.complete);
    run(1);assert.ok(race.players[1-i].dnf);
    const end={...car};run(100);assert.ok(Math.hypot(end.x-car.x,end.z-car.z)>10);
  });
}

test('automatic driver cannot change the other player’s recovery lane',()=>{
  const {race,run,key,a,b}=setup();
  run(360);
  race.players[0].next=gateCount;
  Object.assign(a,{x:148.28,z:-.03,vz:20,yaw:0});
  run(1);
  race.players[1].safe=0;
  key('Backspace');run(1);
  assert.equal(b.x,150-1.72);
  assert.equal(race.interaction.ghost[1],240);
});

for(const dir of [1,-1] as const) for(const timeout of [true,false]){
  test('live classification locks results and keeps both cars moving '+dir+' DNF '+timeout,()=>{
    const {race,run,drivers,key}=setup(dir);
    run(360);
    const first=dir===1?0:1;
    const cross=(i:number)=>{
      race.players[i].next=gateCount;
      Object.assign(drivers[i].car,{x:150,z:-.03*dir,vz:20*dir,yaw:dir===1?0:Math.PI});
      run(1);
    };
    cross(first);
    run(120);
    const age=race.shotTime(first);
    if(timeout) run(3480);
    else cross(1-first);
    assert.ok(race.complete);
    assert.equal(race.players[1-first].dnf,timeout);
    assert.equal(race.players[first].position,1);
    const result=JSON.stringify(race.players), time=race.time;
    const totals=()=>drivers.map(({car:c})=>[c.xp,c.charge,c.damage]);
    const frozen=totals();
    key('KeyR');key('Backspace');key('KeyE');key('Enter');
    for(let j=0;j<75;j++){
      run(120);
      for(const {car} of drivers){
        const r=nearest(car.x,car.z);
        assert.ok(r.distance<13.1);
        assert.ok(dir*(car.vx*r.direction.x+car.vz*r.direction.z)>3);
      }
    }
    assert.equal(race.time,time);
    assert.deepEqual(totals(),frozen);
    assert.equal(JSON.stringify(race.players),result);
    assert.ok(race.shotTime(first)>age+75 && race.shotTime(1-first)>=75);
  });
}

test('race counters exclude grid, launch, empty boost, cancellation and automatic recovery',()=>{
  const {race,run,key,a}=setup();
  const m=race.players[0].metrics;
  run(359);key('KeyW');key('KeyE');run(1);
  assert.equal(m.top,0);
  run(1);assert.ok(race.launched);assert.equal(m.boosts,0);
  key('KeyE',false);a.vz=18;a.charge=30;
  key('KeyE');run(10);assert.equal(m.boosts,1);
  key('KeyE',false);key('KeyE');run(1);assert.equal(m.boosts,1);
  key('KeyE',false);key('KeyE');a.charge=.01;run(1);assert.equal(m.boosts,2);
  const top=m.top;
  key('KeyR');run(1);assert.equal(m.resets,1);
  a.x=300;a.vx=200;run(1);
  assert.equal(m.top,top);assert.equal(m.resets,1);
  assert.equal(race.players[1].metrics.resets,0);
  assert.equal(race.players[1].metrics.boosts,0);
});

test('record bank damage before repair and include later damage only when enabled',()=>{
  for(const damage of [true,false]){
    const {race,run,a}=setup(1,{damage});
    run(360);
    const m=race.players[0].metrics;
    for(let j=0;j<10;j++){
      Object.assign(a,{x:162.999,z:0,yaw:Math.PI/2,vx:30,vz:0,impactCooldown:0});
      run(1);
    }
    assert.equal(m.damage,damage?10*CONFIG.impactDamage:0);
    assert.equal(m.resets,0);
  }
});

test('physical drift duration and XP freeze on classification',()=>{
  const {race,run,key,a}=setup();
  run(360);key('ShiftLeft');run(20);
  const p=race.players[0];assert.equal(p.metrics.longest,0);
  a.vz=23;key('KeyA');run(66);
  assert.ok(p.metrics.longest>0 && p.metrics.longest<=66*CONFIG.step && a.xp>0);
  key('KeyR');run(1);
  Object.assign(a,{x:150,z:-.03,vz:19,vx:0,yaw:0});
  p.next=gateCount;run(1);
  const row=p.result!;
  assert.ok(Object.isFrozen(row));assert.equal(row.xp,Math.floor(a.xp));
  assert.equal(row.finish,p.best);assert.equal(row.position,1);
  assert.equal(race.classification,undefined);
  run(3601);assert.equal(race.classification!.rows[0],row);
  const dnf=race.classification!.rows[1];
  assert.ok(dnf.dnf && !dnf.finish && !Number.isFinite(dnf.best));
  assert.ok(Object.isFrozen(race.classification!.rows));
});
