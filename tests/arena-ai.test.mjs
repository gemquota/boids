import test from "node:test";
import assert from "node:assert/strict";
import { chooseArenaPursuit, arenaCombatTelegraph, arenaAttackTelegraph } from "../combat/arena-ai.js";

const fighter=(overrides={})=>({id:2,x:0,y:0,radius:4,health:1,traits:{aggression:.8,defense:1,maneuverability:1},...overrides});
const target=(overrides={})=>({id:1,x:100,y:0,radius:4,health:1,...overrides});

test("arena opponent closes distance with aggression-scaled pursuit",()=>{
 const result=chooseArenaPursuit(fighter(),target(),0);
 assert.equal(result.mode,"pursue");
 assert.ok(result.thrust>1);
 assert.equal(result.heading,0);
 assert.equal(result.telegraph.kind,"approach");
 assert.ok(result.telegraph.expiresAt>0);
});

test("arena opponent circles at engagement distance instead of charging through the player",()=>{
 const result=chooseArenaPursuit(fighter(),target({x:18}),10);
 assert.equal(result.mode,"circle");
 assert.equal(result.telegraph.kind,"circle");
 assert.ok(result.thrust>0&&result.thrust<1);
 assert.ok(Math.abs(result.heading)>0.5);
});

test("injured fragile opponent creates space instead of mindlessly charging",()=>{
 const result=chooseArenaPursuit(fighter({health:.2,traits:{aggression:.8,defense:.4,maneuverability:1}}),target({x:15}),10);
 assert.equal(result.mode,"retreat");
 assert.equal(result.telegraph.kind,"retreat");
 assert.ok(Math.abs(result.heading)>3);
});

test("arena opponent orbit direction changes on a bounded cadence",()=>{
 const a=chooseArenaPursuit(fighter(),target({x:18}),0);
 const b=chooseArenaPursuit(fighter(),target({x:18}),72);
 assert.notEqual(Math.sign(a.heading),Math.sign(b.heading));
});

test("arena pursuit is deterministic and safely ignores missing or dead fighters",()=>{
 const actor=fighter(),opponent=target();
 assert.deepEqual(chooseArenaPursuit(actor,opponent,42),chooseArenaPursuit(actor,opponent,42));
 assert.equal(chooseArenaPursuit(actor,null,42),null);
 assert.equal(chooseArenaPursuit(actor,{...opponent,dead:true},42),null);
});


test("confirmed arena hit briefly overrides movement cue with a recovery window",()=>{
 const actor=fighter({lastAttack:1,lastAttackTick:20}),opponent=target({id:1});
 const cue=arenaCombatTelegraph(actor,opponent,24);
 assert.equal(cue.kind,"recovery");
 assert.equal(cue.expiresAt,29);
 assert.ok(cue.intensity>0);
 assert.equal(arenaCombatTelegraph(actor,opponent,30),null);
 assert.equal(arenaCombatTelegraph(fighter(),opponent,24),null);
});

test("strike warning requires a ready carnivorous attacker inside warning range",()=>{
 const actor=fighter({radius:4,attackCooldown:0,traits:{carnivory:.8,aggression:.8,defense:1,maneuverability:1}});
 const opponent=target({x:14,radius:4});
 const cue=arenaAttackTelegraph(actor,opponent,40);
 assert.equal(cue.kind,"windup");
 assert.equal(cue.expiresAt,46);
 assert.ok(cue.intensity>0);
 assert.equal(arenaAttackTelegraph({...actor,attackCooldown:2},opponent,40),null);
 assert.equal(arenaAttackTelegraph({...actor,combatRiding:{victimId:9}},opponent,40),null);
 assert.equal(arenaAttackTelegraph({...actor,combatStun:2},opponent,40),null);
 assert.equal(arenaAttackTelegraph({...actor,traits:{carnivory:.1}},opponent,40),null);
 assert.equal(arenaAttackTelegraph(actor,target({x:40}),40),null);
});


test("player parry prompt follows a live opponent strike cue", async () => {
 const {arenaParryPrompt}=await import("../combat/arena-ai.js");
 const player={id:1,x:10,y:10,radius:3,parryFrames:0};
 const rival={id:2,x:20,y:10,radius:3};
 const strike={kind:"windup",heading:0,intensity:.8,expiresAt:20};
 assert.equal(arenaParryPrompt(player,rival,strike,10).kind,"parry-now");
 assert.equal(arenaParryPrompt(player,rival,strike,10).remainingFrames,10);
 player.parryFrames=8;player.parryTargetId=rival.id;
 const active=arenaParryPrompt(player,rival,strike,10);
 assert.equal(active.kind,"parry-active");
 assert.equal(active.heading,0);
 assert.equal(active.remainingFrames,8);
 assert.equal(arenaParryPrompt({...player,parryTargetId:99},rival,strike,10),null);
 assert.equal(arenaParryPrompt(player,rival,strike,20).kind,"parry-active");
 player.parryFrames=0;
 assert.equal(arenaParryPrompt(player,rival,strike,20),null);
 const punish=arenaParryPrompt(player,{...rival,combatStun:17,parryStunnedBy:player.id,parryStunUntilTick:38},null,21);
 assert.equal(punish.kind,"riposte-open");
 assert.equal(punish.remainingFrames,17);
 assert.equal(arenaParryPrompt(player,{...rival,combatStun:17},null,21),null);
 assert.equal(arenaParryPrompt(player,rival,{...strike,kind:"circle"},10),null);
 assert.equal(arenaParryPrompt({...player,combatStun:4},rival,strike,10),null);
 assert.equal(arenaParryPrompt({...player,burrowed:true},rival,strike,10),null);
});


test("riposte prompt expires with the parry-caused stun window", async () => {
 const {arenaParryPrompt}=await import("../combat/arena-ai.js");
 const player={id:1,x:0,y:0};
 const rival={id:2,x:5,y:0,combatStun:2,parryStunnedBy:1,parryStunUntilTick:12};
 assert.equal(arenaParryPrompt(player,rival,null,10).kind,"riposte-open");
 assert.equal(arenaParryPrompt(player,rival,null,13),null);
});
