import assert from 'node:assert/strict';
import test from 'node:test';
import { createCar, stepCar } from '../src/physics.ts';
import { CONFIG } from '../src/config.ts';
import { neutral } from '../src/driver.ts';
import { turnAt, reflection } from '../src/turnBoards.ts';

test('a fresh bank strike signals sound with or without damage, scraping cannot retrigger it',()=>{
  for (const damage of [false,true]) {
    const car=createCar();
    function hit(vx:number) {
      Object.assign(car,{x:162.999,yaw:Math.PI/2,vx,vz:0});
      return stepCar(car,neutral,CONFIG.step,2,{damage,pushing:false});
    }
    assert.equal(hit(18),1);
    assert.equal(car.damage>0,damage);
    assert.equal(hit(18),undefined);
    car.impactCooldown=0;
    const tap=hit(3)!;
    assert.ok(tap>0 && tap<1);
  }
});

test('the chevron reverses with travel, and only nearby forward headlight beams brighten it',()=>{
  assert.ok(turnAt(.55,1)<-.23 && turnAt(.55,-1)>.23);
  assert.ok(Math.abs(turnAt(Math.PI/2,1))<.23);
  const shine=(cos:number,metres:number)=>reflection(cos,metres,Math.PI/8,25);
  assert.equal(shine(1,15),1);
  assert.ok(shine(.85,22)>0 && shine(.85,22)<1);
  assert.equal(shine(-1,10),0);
  assert.equal(shine(1,40),0);
});
