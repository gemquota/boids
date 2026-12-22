import test from "node:test";
import assert from "node:assert/strict";
import { createVaultCommand } from "../combat/vault.js";
import { applyCombatCommands } from "../combat/host-adapter.js";
import { stepWorld } from "../core/simulation.js";
function arena(){return{tick:0,width:200,height:120,agents:[
 {id:1,kind:"centipede",x:30,y:60,vx:0,vy:0,z:0,vz:0,health:1,injury:0,radius:4,segments:8,traits:{speed:1}},
 {id:2,kind:"centipede",x:50,y:60,vx:0,vy:0,z:0,vz:0,health:1,injury:0,radius:4,segments:8,mass:1.5,bodySegments:Array.from({length:8},(_,i)=>({x:50-i*4,y:60})),traits:{speed:1}}
]};}
test("vault command validates range and starts a bounded ballistic arc",()=>{
 const w=arena(),actor=w.agents[0],cmd=createVaultCommand(actor,{targetX:50,targetY:60,tick:0});
 assert.ok(cmd);assert.equal(applyCombatCommands(w,[cmd]).results[0].status,"applied");
 assert.equal(actor.airborne,true);assert.ok(actor.vz>0);assert.ok(actor.vx>0);
 assert.equal(createVaultCommand(actor,{targetX:90,targetY:60}),null);
});
test("vault arc returns to ground and landing impact knocks back and staggers nearby organisms",()=>{
 const w=arena(),actor=w.agents[0],target=w.agents[1],cmd=createVaultCommand(actor,{targetX:34,targetY:60,tick:0,launchSpeed:.5,verticalSpeed:2});
 applyCombatCommands(w,[cmd]);
 let landed=false;
 for(let i=0;i<100;i++){stepWorld(w,1,{reproduction:false,linearDamping:1,acceleration:1,braking:1,behaviour:()=>({stop:true})});if(!w.agents[0].airborne&&w.agents[0].landingImpactResults){landed=true;break;}}
 assert.equal(landed,true);assert.ok(w.agents[1].health<1);assert.ok(w.agents[1].combatStun>0);assert.ok(Math.hypot(w.agents[1].vx,w.agents[1].vy)>0);
 assert.equal(w.agents[0].vaultCooldown,100);
});
test("vault landing impact resolves only once",()=>{
 const w=arena(),actor=w.agents[0];actor.landingImpactPending=true;
 const first=stepWorld(w,1,{reproduction:false});const health=w.agents[1].health;
 stepWorld(w,1,{reproduction:false});
 assert.equal(w.agents[1].health,health);assert.equal(w.agents[0].landingImpactPending,false);
});

test("pounce-capable predator can initiate a vault toward visible prey",async()=>{
 const { updateCombat }=await import("../organisms/predation.js");
 const w=arena(),[actor,target]=w.agents;
 actor.traits.pounce=1;actor.senses=[{visible:true,targetId:target.id}];
 target.x=55;target.y=60;
 updateCombat(w,1,{random:()=>.99});
 assert.equal(actor.airborne,true);
 assert.ok(actor.vz>0);
 assert.ok(actor.vaultCooldown>0);
});

test("landing impact respects vertical separation and ignores targets above its contact envelope",()=>{
 const w=arena();
 w.agents[0].landingImpactPending=true;
 w.agents[1].x=40;w.agents[1].z=12;
 const first=stepWorld(w,1,{reproduction:false,behaviour:()=>({stop:true})});
 assert.equal(w.agents[1].health,1);
 assert.equal(first.population,2);
 assert.equal(w.agents[0].landingImpactResults.length,0);
});
test("landing impact still affects targets within the vertical contact envelope",()=>{
 const w=arena();
 w.agents[0].landingImpactPending=true;
 w.agents[1].x=40;w.agents[1].z=6;
 stepWorld(w,1,{reproduction:false,behaviour:()=>({stop:true})});
 assert.ok(w.agents[1].health<1);
 assert.equal(w.agents[0].landingImpactResults[0].verticalGap,6);
});

test("vault landing records impact against an articulated centipede segment",()=>{
 const w=arena();
 w.agents[0].landingImpactPending=true;
 w.agents[1].x=42;
 stepWorld(w,1,{reproduction:false,behaviour:()=>({stop:true})});
 const target=w.agents[1];
 assert.ok(target.lastSegmentImpact);
 assert.ok(target.segmentDamage[target.lastSegmentImpact.index]>0);
 assert.equal(target.lastSegmentImpact.attackerId,1);
});

test("vault landing adapts impact strength to the sampled water surface",async()=>{
 const {resolveVaultLanding}=await import("../combat/vault.js");
 const w=arena();w.agents[0].landingImpactPending=true;w.agents[1].x=42;
 const wet=resolveVaultLanding(w,w.agents[0],{sampleTerrain:()=>({water:true,moisture:1})});
 assert.equal(wet[0].surface.water,true);assert.equal(wet[0].surface.impactScale,.55);
 assert.ok(w.agents[1].health>.92);
});
