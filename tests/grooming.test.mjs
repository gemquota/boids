import test from "node:test";
import assert from "node:assert/strict";
import { updateGrooming } from "../organisms/grooming.js";

const make=(id,overrides={})=>({id,x:0,y:0,vx:1,vy:0,energy:1,health:1,injury:0,dead:false,traits:{grooming:1},...overrides});

test("wet substrate accumulates grooming need and starts a visible grooming state",()=>{
 const organism=make(1,{groomingNeed:.279});
 const world={agents:[organism],tick:40};
 const result=updateGrooming(world,1,{environmentAt:()=>({moisture:1})});
 assert.equal(result.started,1);
 assert.equal(organism.activity,"grooming");
 assert.equal(organism.groomingProgress,0);
});

test("grooming completes, removes surface debris and emits a bounded visual event",()=>{
 const organism=make(1,{activity:"grooming",groomingProgress:27,surfaceDebris:.8,groomingNeed:.7,parasiteIrritation:.2});
 const world={agents:[organism],tick:68};
 const result=updateGrooming(world,1,{environmentAt:()=>({moisture:0})});
 assert.equal(result.completed,1);
 assert.equal(organism.activity,null);
 assert.ok(organism.surfaceDebris<.8);
 assert.ok(organism.groomingNeed<.7);
 assert.ok(organism.parasiteIrritation<.2);
 assert.equal(organism.visualEvents.at(-1).id,"grooming");
 assert.equal(world.groomingEvents.at(-1).type,"completed");
});

test("grooming does not interrupt combat, feeding, nesting or parasitic attachment",()=>{
 for(const activity of ["feeding","parasitic","incubating","patrolling"]){
  const organism=make(1,{activity,groomingNeed:1});
  updateGrooming({agents:[organism],tick:1},1);
  assert.equal(organism.activity,activity);
 }
 const fighter=make(2,{groomingNeed:1,combatIntent:{targetId:3}});
 updateGrooming({agents:[fighter],tick:1},1);
 assert.equal(fighter.activity??null,null);
});

test("grooming has no direct healing effect and respects cooldown",()=>{
 const organism=make(1,{activity:"grooming",groomingProgress:27,health:.4,injury:.8,groomingCooldown:0});
 updateGrooming({agents:[organism],tick:28},1);
 assert.equal(organism.health,.4);
 assert.ok(organism.groomingCooldown>0);
 const need=organism.groomingNeed;
 const result=updateGrooming({agents:[organism],tick:29},1);
 assert.equal(result.started,0);
 assert.ok(organism.groomingNeed>=need);
});
