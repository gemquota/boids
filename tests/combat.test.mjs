import test from "node:test";
import assert from "node:assert/strict";
import {
  COMBAT_MOTIVES, requestCombatIntent, getCombatIntent,
  clearCombatIntent, canEngageCombat
} from "../organisms/combat.js";

const organism = (id, overrides = {}) => ({ id, dead: false, attackCooldown: 0, traits: { carnivory: 0, aggression: 0.2 }, ...overrides });

test("combat motives distinguish predation from non-predatory conflict", () => {
  assert.deepEqual(COMBAT_MOTIVES, ["predation", "resource", "mating", "defense"]);
});

test("non-carnivores can receive explicit resource, mating and defence intents", () => {
  const a = organism(1), b = organism(2);
  for (const motive of ["resource", "mating", "defense"]) {
    assert.equal(requestCombatIntent(a, b, motive, 10), true);
    const intent = getCombatIntent(a, b, 10);
    assert.equal(canEngageCombat(a, b, intent, 10), true);
  }
});

test("predation intent still requires carnivory", () => {
  const a = organism(1), b = organism(2);
  requestCombatIntent(a, b, "predation", 10);
  assert.equal(canEngageCombat(a, b, getCombatIntent(a, b, 10), 10), false);
  a.traits.carnivory = 0.4;
  assert.equal(canEngageCombat(a, b, getCombatIntent(a, b, 10), 10), true);
});

test("intents are target-bound, expire deterministically and can be cleared", () => {
  const a = organism(1), b = organism(2), other = organism(3);
  requestCombatIntent(a, b, "resource", 10, 5);
  assert.equal(getCombatIntent(a, other, 12), null);
  assert.equal(canEngageCombat(a, b, getCombatIntent(a, b, 16), 16), false);
  requestCombatIntent(a, b, "mating", 20);
  assert.equal(clearCombatIntent(a, other.id), false);
  assert.equal(clearCombatIntent(a, b.id), true);
  assert.equal(getCombatIntent(a, b, 20), null);
});

test("dead participants, cooldowns and unsupported motives cannot engage", () => {
  const a = organism(1), b = organism(2);
  assert.equal(requestCombatIntent(a, b, "territory", 0), false);
  requestCombatIntent(a, b, "resource", 0);
  a.attackCooldown = 2;
  assert.equal(canEngageCombat(a, b, getCombatIntent(a, b, 0), 0), false);
  a.attackCooldown = 0;
  b.dead = true;
  assert.equal(canEngageCombat(a, b, getCombatIntent(a, b, 0), 0), false);
});

test("a non-carnivore can physically strike a rival under an explicit resource intent", async () => {
  const { updateCombat } = await import("../organisms/predation.js");
  const attacker = organism(1, {
    x: 50, y: 50, vx: 1, vy: 0, radius: 4, mass: 1, energy: 1,
    traits: { carnivory: 0, aggression: 0.2, attack: 2, damage: 0.8, defense: 1, attackSpeed: 1, tracking: 1, flee: 0.1 }
  });
  const defender = organism(2, {
    x: 55, y: 50, vx: -1, vy: 0, radius: 4, mass: 1, energy: 1,
    traits: { carnivory: 0, aggression: 0.2, attack: 1, damage: 0.3, defense: 0.5, attackSpeed: 1, tracking: 1, flee: 0.1 }
  });
  requestCombatIntent(attacker, defender, "resource", 1, 30);
  const world = { agents: [attacker, defender], width: 100, height: 100, tick: 1, deaths: 0 };
  updateCombat(world, 1, { random: () => 0.99 });
  assert.ok(defender.health < 1, "the target should receive physical damage");
  assert.equal(defender.lastAttacker, attacker.id);
  assert.equal(world.combatEvents.at(-1).motive, "resource");
  assert.equal(attacker.traits.carnivory, 0);
});

test("Centi physiology gives centipedes armor-scaled vitality and localized segment wear",async()=>{
 const {centipedeArmorFactor,centipedeMaxHealth,ensureCombatVitality,damageCentipedeSegment}=await import("../organisms/combat-physiology.js");
 const agent={kind:"centipede",segments:8,traits:{defense:1},health:1};
 ensureCombatVitality(agent);
 assert.ok(agent.maxHp>0&&agent.hp===agent.maxHp);assert.equal(agent.segmentHealth.length,8);
 const before=agent.segmentHealth[5],hit=damageCentipedeSegment(agent,1,5);
 assert.ok(hit.wear>0);assert.ok(agent.segmentHealth[5]<before);
 assert.ok(centipedeArmorFactor({...agent,morphology:{branch:0}})>centipedeArmorFactor(agent));
 assert.ok(centipedeMaxHealth({...agent,ascensionTier:3})>centipedeMaxHealth(agent));
});
test("repeated localized hits fracture a rear segment while preserving the head",async()=>{
 const {damageCentipedeSegment}=await import("../organisms/combat-physiology.js");
 const agent={kind:"centipede",segments:6,traits:{defense:1}};
 let hit;for(let i=0;i<40;i++)hit=damageCentipedeSegment(agent,1,5);
 assert.equal(hit.brokenIndex,5);assert.ok(agent.segmentHealth[0]>0);
});

test("front-on centipede clashes establish paired mandible locks",async()=>{
 const {updateCombat}=await import("../organisms/predation.js");
 const make=(id,x,vx)=>({id,kind:"centipede",x,y:50,vx,vy:0,energy:1,health:1,mass:2,baseMass:2,radius:5,segments:6,bodySegments:[{x,y:50},{x:x-vx*5,y:50},{x:x-vx*10,y:50},{x:x-vx*15,y:50},{x:x-vx*20,y:50},{x:x-vx*25,y:50}],traits:{attack:1,damage:.6,defense:1,aggression:.8,carnivory:.5,attackSpeed:1,attackCost:1,tracking:1,flee:.1},senses:[{visible:true,targetId:id===1?2:1}]});
 const a=make(1,50,1),b=make(2,58,-1),world={agents:[a,b],width:200,height:100,tick:1,deaths:0};
 updateCombat(world,1,{random:()=>.1});
 assert.equal(a.jawLatch?.mode,"wrestle");assert.equal(b.jawLatch?.mode,"wrestle");
 assert.equal(a.jawLatch.targetId,b.id);assert.equal(b.jawLatch.targetId,a.id);
});
test("mandible wrestling applies a mass-weighted hold and produces periodic neck bites",async()=>{
 const {updateCombat}=await import("../organisms/predation.js");
 const make=(id,x,vx)=>({id,kind:"centipede",x,y:50,vx,vy:0,energy:1,health:1,mass:2,baseMass:2,radius:5,segments:6,bodySegments:[{x,y:50},{x:x-vx*5,y:50},{x:x-vx*10,y:50},{x:x-vx*15,y:50},{x:x-vx*20,y:50},{x:x-vx*25,y:50}],traits:{attack:1,damage:.6,defense:1,aggression:.8,carnivory:.5,attackSpeed:1,attackCost:1,tracking:1,flee:.1},senses:[{visible:true,targetId:id===1?2:1}]});
 const a=make(1,50,1),b=make(2,58,-1),world={agents:[a,b],width:200,height:100,tick:1,deaths:0};
 updateCombat(world,1,{random:()=>.1});
 const spin=a.spin||0;
 for(let tick=2;tick<=7;tick++){world.tick=tick;updateCombat(world,1,{random:()=>.1})}
 assert.ok(a.jawLatch?.age>=5||b.jawLatch?.age>=5||world.combatEvents.some(event=>event.wrestleNeckBite));
 assert.ok((a.spin||0)!==spin||world.combatEvents.some(event=>event.wrestleNeckBite));
});


test("paired jaw latch timer is stable when the target is processed first", async () => {
 const { updateCombat } = await import("../organisms/predation.js");
 const make=(id,x,vx)=>({id,kind:"centipede",x,y:50,vx,vy:0,energy:1,health:1,mass:2,baseMass:2,radius:5,segments:6,bodySegments:[{x,y:50},{x:x-vx*5,y:50},{x:x-vx*10,y:50},{x:x-vx*15,y:50},{x:x-vx*20,y:50},{x:x-vx*25,y:50}],traits:{attack:1,damage:.6,defense:1,aggression:.8,carnivory:.5,attackSpeed:1,attackCost:1,tracking:1,flee:.1},senses:[{visible:true,targetId:id===1?2:1}]});
 const initiator=make(1,50,1),target=make(2,58,-1),world={agents:[initiator,target],width:200,height:100,tick:1,deaths:0};
 updateCombat(world,1,{random:()=>.1});
 assert.equal(initiator.jawLatch?.mode,"wrestle");
 world.agents=[target,initiator];
 const remaining=initiator.jawLatch.remaining;
 world.tick=2;
 updateCombat(world,1,{random:()=>.1});
 assert.ok(initiator.jawLatch?.remaining<remaining,"initiator advances the shared timer once");
 assert.equal(target.jawLatch?.remaining,initiator.jawLatch.remaining,"mirrored latch stays synchronized");
});
