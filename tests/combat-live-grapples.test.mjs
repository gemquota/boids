import test from "node:test";
import assert from "node:assert/strict";
import { advanceLiveGrapples } from "../combat/live-grapples.js";
import { applyCombatCommands } from "../combat/host-adapter.js";
import { createCombatCommand } from "../combat/adapter-contract.js";

function mountedWorld({x=50,y=50,phase="scramble"}={}) {
  const rider={id:1,x:x-8,y,vx:0,vy:0,radius:4,health:1,energy:1,traits:{attack:1,damage:.5}};
  const victim={id:2,x,y,vx:1,vy:0,radius:6,health:1,energy:1,spin:0,traits:{attack:1},combatMount:{
    riderId:1,phase,latchTimer:46,shakeProgress:0,phaseTimer:0,biteTimer:0,prevHeading:0,lastTurnSign:0
  },grappledBy:1};
  victim.bodySegments=Array.from({length:10},(_,i)=>({x:x-i*5,y:y+Math.sin(i*.1)*2}));
  rider.combatRiding={victimId:2,phase};
  rider.grappling=2;
  return{tick:20,width:200,height:200,agents:[rider,victim]};
}

test("live mount anchors rider and restrains victim movement",()=>{
  const world=mountedWorld(),rider=world.agents[0],victim=world.agents[1];
  const before=Math.hypot(victim.vx,victim.vy);
  advanceLiveGrapples(world,1);
  const anchor=victim.bodySegments[2];
  assert.ok(Math.hypot(rider.x-anchor.x,rider.y-anchor.y)<8);
  assert.ok(Math.hypot(victim.vx,victim.vy)<before);
  assert.equal(rider.combatRiding.phase,"scramble");
});

test("mount progresses through coiling to timed neck bites",()=>{
  const world=mountedWorld();
  for(let i=0;i<18;i++)advanceLiveGrapples(world,1);
  assert.equal(world.agents[1].combatMount.phase,"coiling");
  for(let i=0;i<42;i++)advanceLiveGrapples(world,1);
  assert.equal(world.agents[1].combatMount.phase,"neckBite");
  for(let i=0;i<18;i++)advanceLiveGrapples(world,1);
  assert.ok(world.agents[1].health<1);
  assert.equal(world.combatEvents,undefined);
});

test("wall scraping builds escape pressure and releases both participants",()=>{
  const world=mountedWorld({x:5,y:50,phase:"neckBite"});
  world.agents[1].combatMount.shakeProgress=70;
  advanceLiveGrapples(world,1);
  assert.equal(world.agents[1].combatMount,undefined);
  assert.equal(world.agents[0].combatRiding,undefined);
});

test("turning resistance and alternating thrash increase escape progress",()=>{
  const world=mountedWorld({phase:"coiling"});
  const victim=world.agents[1];
  victim.combatMount.prevHeading=0;
  victim.vx=0;victim.vy=1;
  advanceLiveGrapples(world,1);
  const first=victim.combatMount.shakeProgress;
  victim.vx=1;victim.vy=0;
  advanceLiveGrapples(world,1);
  assert.ok(victim.combatMount.shakeProgress>first);
});


test("autonomous mounted victims make repeated strength-based escape attempts",()=>{
 const world=mountedWorld({phase:"coiling"}),rider=world.agents[0],victim=world.agents[1];
 rider.traits.attack=.25;
 victim.traits.defense=2.4;victim.traits.maneuverability=2.4;victim.traits.attack=1.4;
 const before=rider.health;
 for(let i=0;i<56;i++)advanceLiveGrapples(world,1);
 assert.ok(victim.combatMount?.shakeProgress>0||victim.combatMount===undefined);
 assert.ok(rider.health<before);
});
