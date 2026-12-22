import test from "node:test";
import assert from "node:assert/strict";
import { createSegmentSweepCommand } from "../combat/body-sweep.js";
import { applyCombatCommands } from "../combat/host-adapter.js";
function world(){const target={id:2,kind:"centipede",x:100,y:100,radius:4,segments:10,mass:1.76,health:1,injury:0,bodySegments:Array.from({length:10},(_,i)=>({x:100-i*8,y:100}))};const actor={id:1,kind:"centipede",x:38,y:100,radius:4,health:1,injury:0,traits:{attack:1}};return{tick:20,width:300,height:200,agents:[actor,target]};}
test("body sweep selects the nearest articulated segment",()=>{const w=world(),cmd=createSegmentSweepCommand(w.agents[0],w.agents[1],{tick:w.tick,reach:12});assert.equal(cmd.data.segmentIndex,8);assert.equal(cmd.data.segmentCount,10);});
test("validated sweep damages its selected segment and retries are idempotent",()=>{const w=world(),[actor,target]=w.agents,cmd=createSegmentSweepCommand(actor,target,{tick:w.tick,reach:12,damage:.12}),first=applyCombatCommands(w,[cmd]);assert.equal(first.results[0].status,"applied");assert.equal(target.segmentDamage[8],.12);assert.equal(actor.segmentSweepCooldown,18);assert.equal(applyCombatCommands(w,[cmd],first.hostState).results[0].status,"duplicate");assert.equal(target.segmentDamage[8],.12);});
test("sweep rejects forged segment indices and misdirected strikes",()=>{const w=world(),[actor,target]=w.agents,cmd=createSegmentSweepCommand(actor,target,{tick:w.tick,reach:12});assert.equal(applyCombatCommands(w,[{...cmd,data:{...cmd.data,segmentIndex:0}}]).results[0].status,"rejected");assert.equal(applyCombatCommands(w,[{...cmd,data:{...cmd.data,direction:{x:1,y:0}}}]).results[0].status,"rejected");});

test("repeated tail-segment damage eventually severs the damaged tail",()=>{
 const w=world(),[actor,target]=w.agents;
 for(let tick=20;tick<23;tick++){
  actor.segmentSweepCooldown=0;
  const cmd=createSegmentSweepCommand(actor,target,{tick,reach:12,damage:.12});
  const result=applyCombatCommands(w,[cmd]);
  assert.equal(result.results[0].status,"applied");
 }
 assert.equal(target.segments,8);
 assert.equal(target.bodySegments.length,8);
 assert.equal(target.lostSegments,2);
 assert.equal(w.meatChunks.length,1);
 assert.equal(w.meatChunks[0].kind,"centipede-segment-chunk");
});
