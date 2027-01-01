import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, RaceMetrics, type Classification } from '../src/results.ts';
import { Progress } from '../src/course.ts';

test('session awards only completed races once and preserves direction records across refresh',()=>{
  const store=new Map<string,string>();
  const storage={ getItem:(k:string)=>store.get(k), setItem:(k:string,v:string)=>store.set(k,v) } as unknown as Storage;
  const session=new Session(storage);
  const m=new RaceMetrics();
  const result:Classification={direction:1,rows:[
    m.freeze(Object.assign(new Progress(),{position:2,dnf:true,best:51}),12),
    m.freeze(Object.assign(new Progress(),{position:1,finish:90,best:43}),30)
  ]};
  session.award(undefined);
  assert.deepEqual(session.scores.wins,[0,0]);
  session.award(result);session.award(result);
  assert.deepEqual(session.scores.wins,[0,1]);
  assert.deepEqual(session.records(1),[51,43]);
  assert.deepEqual(session.records(-1),[0,0]);
  const next=new Session(storage);
  assert.deepEqual(next.scores,session.scores);
  const reverse:Classification={...result,direction:-1};
  next.award(reverse);
  assert.deepEqual(next.scores.wins,[0,2]);
  next.reset();next.award(reverse);
  assert.deepEqual(new Session(storage).scores,{wins:[0,0],clockwise:[0,0],anticlockwise:[0,0]});
});

test('discontinuous slides never combine, and contact spikes cannot set a speed record',()=>{
  const m=new RaceMetrics();
  for(let i=0;i<30;i++) m.sample(20,true);
  m.sample(200,false);
  for(let i=0;i<20;i++) m.sample(10,true);
  assert.equal(m.top,20);assert.equal(m.longest,.25);
});
