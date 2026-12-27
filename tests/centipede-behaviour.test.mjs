import test from "node:test";
import assert from "node:assert/strict";
import {selectCentipedePercept,centipedeSteeringIntent} from "../organisms/centipede-behaviour.js";
import {createVisionField,castVision} from "../organisms/senses.js";

test("target arbitration prioritizes a close large threat over irrelevant nearby objects",()=>{
 const agent={energy:.7,radius:4,traits:{carnivory:.5,aggression:.7},senses:[
  {kind:"plant",distance:9,bearing:.1,confidence:1,visible:true,size:8},
  {kind:"centipede",distance:24,bearing:-.4,confidence:.95,visible:true,size:9},
  {kind:"centipede",distance:130,bearing:.8,confidence:.7,visible:false,size:3}
 ]};
 const target=selectCentipedePercept(agent);
 assert.equal(target.kind,"centipede");
 assert.equal(target.distance,24);
});

test("target arbitration favours edible plants when the organism is hungry",()=>{
 const agent={energy:.3,radius:3,traits:{carnivory:0},senses:[
  {kind:"centipede",distance:12,bearing:0,confidence:.8,visible:true,size:3},
  {kind:"plant",distance:32,bearing:.3,confidence:.9,visible:true,size:8}
 ]};
 assert.equal(selectCentipedePercept(agent).kind,"plant");
});

test("neural steering turns toward food and away from a large threat",()=>{
 const agent={x:0,y:0,vx:1,vy:0,energy:.3,radius:3,traits:{aggression:.5,maneuverability:1}};
 const food=centipedeSteeringIntent(agent,[.5,.5,.9,.1],{kind:"plant",bearing:.7,confidence:1,size:4});
 const threat=centipedeSteeringIntent(agent,[.5,.5,.9,.9],{kind:"centipede",bearing:.7,confidence:1,size:8});
 assert.ok(food.heading>0);
 assert.ok(threat.heading<food.heading);
 assert.ok(threat.thrust>=.18&&threat.thrust<=1.35);
});

test("percept selection ignores stale and malformed observations",()=>{
 const agent={energy:1,radius:3,senses:[
  {kind:"plant",distance:10,bearing:0,confidence:.01},
  {kind:"plant",distance:NaN,bearing:0,confidence:1},
  {kind:"plant",distance:20,bearing:0,confidence:.8}
 ]};
 assert.equal(selectCentipedePercept(agent).distance,20);
});


test("vision does not wrap targets across opposite world boundaries",()=>{
 const agent={id:1,x:2,y:50,vx:-1,vy:0,age:0};
 const target={id:2,x:98,y:50,vx:0,vy:0,radius:4,kind:"centipede"};
 const field=createVisionField([agent,target],100,100,20);
 const senses=castVision(agent,[agent,target],{field,rays:3,range:20,fieldOfView:1.2,dt:1});
 assert.ok(senses.every(s=>s.targetId!==target.id));
});
