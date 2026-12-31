import test from 'node:test';
import assert from 'node:assert/strict';
import { Grid, driverName, liveries } from '../src/grid.ts';
import { createVehicle, secondVehicle, paintSelector } from '../src/rallyModel.ts';

test('names fall back and stay bounded',()=>{
  assert.equal(driverName('   ',1),'Player 2');
  assert.equal(driverName(' a'.repeat(30),0).length,16);
});
test('independent wraparound choices support matching cars and clear only the changed ready state',()=>{
  const grid=new Grid();
  grid.ready.fill(true);
  grid.cycle(0,-1);
  assert.deepEqual(grid.picks,[0,0]);
  assert.deepEqual(grid.ready,[false,true]);
  grid.cycle(0,-1);
  assert.deepEqual(grid.picks,[5,0]);
});
test('six paint sets leave the other rig and solo materials intact',()=>{
  const a=createVehicle(),b=secondVehicle(a), left=paintSelector(a),right=paintSelector(b);
  const paint=(car:typeof a)=>car.suspension.children[0].children.find((m:any)=>m.material.name==='sr:accent') as any;
  const original=paint(a).material;
  liveries.forEach(([, ,accent],i)=>{
    left(i);
    assert.equal(paint(a).material.color.getHexString(),accent.slice(1));
    assert.equal(paint(b).material,original);
    right(i);assert.equal(paint(a).material,paint(b).material);
    right(-1);
  });
  left(-1);assert.equal(paint(a).material,original);
});

import { warningSites, turnAt } from '../src/turnBoards.ts';
test('four advance signs precede the sharpest bends in each direction',()=>{
  for(const d of [1,-1] as const){
    const sites=warningSites(d);
    assert.equal(sites.length,4);
    for(const t of sites){
      const peak=turnAt(t+d*.31,d);
      assert.ok(Math.abs(peak)>.36);
      assert.equal(Math.sign(peak),Math.sign(turnAt(t,d)));
    }
  }
});
