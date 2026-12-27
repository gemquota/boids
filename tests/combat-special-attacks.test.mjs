import test from "node:test";
import assert from "node:assert/strict";
import { createSpecialAttackCommand, advanceCombatToxins } from "../combat/special-attacks.js";
import { applyCombatCommands } from "../combat/host-adapter.js";
import { stepWorld } from "../core/simulation.js";

function pair(traits={venom:2}) {
  return {
    tick:12,agents:[
      {id:1,kind:"centipede",x:20,y:20,vx:0,vy:0,radius:4,health:1,traits:{attack:1,damage:.5,...traits}},
      {id:2,kind:"centipede",x:27,y:20,vx:0,vy:0,radius:4,health:1,traits:{defense:1}}
    ]
  };
}

test("venom special attack applies immediate damage and a bounded toxin",()=>{
  const world=pair(),[actor,target]=world.agents;
  const command=createSpecialAttackCommand(actor,target,{tick:world.tick,random:()=>0});
  assert.equal(command.data.kind,"venom");
  const result=applyCombatCommands(world,[command]);
  assert.equal(result.results[0].status,"applied");
  assert.ok(target.health<1);
  assert.equal(target.combatToxins.length,1);
  assert.ok(target.combatToxins[0].remaining<=360);
  assert.equal(actor.specialAttackCooldown,110);
});

test("special impacts reject distant or misdirected targets",()=>{
  const world=pair(),[actor,target]=world.agents;
  const command=createSpecialAttackCommand(actor,target,{tick:world.tick,random:()=>0});
  target.x=100;
  const result=applyCombatCommands(world,[command]);
  assert.equal(result.results[0].status,"rejected");
  assert.equal(target.health,1);
});

test("venom damage advances on simulation ticks and expires",()=>{
  const world=pair();
  const target=world.agents[1];
  target.combatToxins=[{sourceId:1,dps:.02,remaining:5}];
  const first=advanceCombatToxins(world,2);
  assert.equal(first.active,1);
  assert.ok(target.health<1);
  advanceCombatToxins(world,2);
  const last=advanceCombatToxins(world,2);
  assert.equal(last.active,0);
  assert.equal(target.combatToxins.length,0);
});

test("pounce special adds bounded forward momentum and stun",()=>{
  const world=pair({pounce:2}),[actor,target]=world.agents;
  const command=createSpecialAttackCommand(actor,target,{tick:world.tick,random:()=>0});
  assert.equal(command.data.kind,"pounce");
  const result=applyCombatCommands(world,[command]);
  assert.equal(result.results[0].status,"applied");
  assert.ok(actor.vx>0);
  assert.ok(target.vx>0);
  assert.ok(target.combatStun>0);
});

test("special attack command retries are idempotent",()=>{
  const world=pair(),[actor,target]=world.agents;
  const command=createSpecialAttackCommand(actor,target,{tick:world.tick,random:()=>0});
  const first=applyCombatCommands(world,[command]);
  const health=target.health;
  const second=applyCombatCommands(world,[command],first.hostState);
  assert.equal(second.results[0].status,"duplicate");
  assert.equal(target.health,health);
});

test("pounce stun slows the real movement integrator and decays",()=>{
 const makeWorld=stun=>({width:200,height:200,tick:0,deaths:0,agents:[{
   id:1,x:100,y:100,vx:1,vy:0,energy:1,age:0,health:1,traits:{speed:1,maneuverability:1},combatStun:stun
 }]});
 const stunned=makeWorld(20),normal=makeWorld(0);
 stepWorld(stunned,1,{maxSpeed:1.65,acceleration:1,braking:1,linearDamping:1,reproduction:false,behaviour:()=>({turn:0,thrust:1})});
 stepWorld(normal,1,{maxSpeed:1.65,acceleration:1,braking:1,linearDamping:1,reproduction:false,behaviour:()=>({turn:0,thrust:1})});
 const slow=Math.hypot(stunned.agents[0].vx,stunned.agents[0].vy);
 const fast=Math.hypot(normal.agents[0].vx,normal.agents[0].vy);
 assert.ok(slow<fast);
 assert.equal(stunned.agents[0].combatStun,19);
});

test("special impacts leave lethal death accounting to predation",()=>{
 const world=pair(),[actor,target]=world.agents;
 target.health=.01;
 const command=createSpecialAttackCommand(actor,target,{tick:world.tick,random:()=>0});
 const result=applyCombatCommands(world,[command]);
 assert.equal(result.results[0].status,"applied");
 assert.equal(target.health,0);
 assert.equal(!!target.dead,false);
 assert.equal(target.lastAttacker,actor.id);
});

test("player special attacks are intercepted by active parry and dash defence", () => {
  const parried = pair(), [attacker, defender] = parried.agents;
  defender.parryFrames = 6;
  defender.parryTargetId = attacker.id;
  const parryCommand = createSpecialAttackCommand(attacker, defender, { tick:parried.tick, random:() => 0 });
  const parryResult = applyCombatCommands(parried, [parryCommand]);
  assert.equal(parryResult.results[0].parried, true);
  assert.equal(defender.health, 1);
  assert.ok(attacker.combatStun >= 26);

  const dodged = pair(), [runner, evader] = dodged.agents;
  evader.combatInvulnerability = 5;
  const dodgeCommand = createSpecialAttackCommand(runner, evader, { tick:dodged.tick, random:() => 0 });
  const dodgeResult = applyCombatCommands(dodged, [dodgeCommand]);
  assert.equal(dodgeResult.results[0].dodged, true);
  assert.equal(evader.health, 1);
});
