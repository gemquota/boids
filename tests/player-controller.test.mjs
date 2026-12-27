import test from "node:test";
import assert from "node:assert/strict";
import { issuePlayerCombatAction, advancePlayerCombat, setPlayerMovementIntent, setPlayerTarget } from "../combat/player-controller.js";

function makeWorld() {
  return {
    tick: 12,
    width: 240,
    height: 160,
    agents: [
      { id: 1, kind: "centipede", x: 40, y: 50, vx: 1, vy: 0, heading: 0, radius: 4,
        health: 1, injury: 0, energy: 1, traits: { attack: 1.2, damage: .6, defense: .4 } },
      { id: 2, kind: "centipede", x: 46, y: 50, vx: 0, vy: 0, heading: Math.PI, radius: 4,
        health: 1, injury: 0, energy: 1, traits: { attack: 1, damage: .4, defense: .5 },
        bodySegments: Array.from({ length: 8 }, (_, index) => ({ x: 46 - index * 2, y: 50 })) }
    ]
  };
}

test("player primary action resolves through the Boids host and records a hit location", () => {
  const world = makeWorld();
  const result = issuePlayerCombatAction(world, 1, "primary");
  assert.equal(result.status, "fired");
  assert.equal(result.applied.status, "applied");
  assert.ok(world.agents[1].health < 1);
  assert.ok(world.agents[1].lastHitLocation);
  assert.equal(world.agents[1].lastAttacker, 1);
  assert.equal(world.agents[0].attackAnim.variant, "fang-slash");
});

test("player parry and dash mutate real combatant state", () => {
  const world = makeWorld();
  const parry = issuePlayerCombatAction(world, 1, "parry");
  assert.equal(parry.status, "fired");
  assert.equal(world.agents[0].parryFrames, 54);

  const dashWorld = makeWorld();
  const before = dashWorld.agents[0].vx;
  const dash = issuePlayerCombatAction(dashWorld, 1, "dash");
  assert.equal(dash.status, "fired");
  assert.ok(dashWorld.agents[0].vx > before);
  assert.ok(dashWorld.agents[0].combatInvulnerability > 0);
});

test("player action windows and invulnerability decay on simulation ticks", () => {
  const world = makeWorld();
  issuePlayerCombatAction(world, 1, "parry");
  advancePlayerCombat(world, 12);
  assert.equal(world.agents[0].parryFrames, 54);
  assert.equal(world.playerCombatStates["1"].tick, 12);
});

test("movement intent is normalized and release produces a neutral input", () => {
  const actor = { id: 1, health: 1 };
  assert.equal(setPlayerMovementIntent(actor, 3, 4), true);
  assert.equal(actor.playerControlled, true);
  assert.ok(Math.abs(actor.playerInput.x - .6) < 1e-9);
  assert.ok(Math.abs(actor.playerInput.y - .8) < 1e-9);
  setPlayerMovementIntent(actor, 0, 0);
  assert.deepEqual(actor.playerInput, { x: 0, y: 0 });
});

test("player vault command launches the controlled organism through the host", () => {
  const world = makeWorld();
  const result = issuePlayerCombatAction(world, 1, "vault");
  assert.equal(result.status, "fired");
  assert.equal(result.applied.status, "applied");
  assert.equal(world.agents[0].airborne, true);
  assert.equal(world.agents[0].vaultCooldown, 72);
  assert.ok(world.agents[0].vz > 0);
});

test("player tail hook severs only a validated posterior hit and creates an ecology chunk", () => {
  const world = makeWorld();
  const attacker = world.agents[0], target = world.agents[1];
  attacker.x = 28;
  target.x = 46;
  target.segments = 8;
  target.mass = 1.6;
  target.bodySegments = Array.from({ length: 8 }, (_, index) => ({ x: 46 - index * 2, y: 50 }));
  const result = issuePlayerCombatAction(world, 1, "hook");
  assert.equal(result.status, "fired");
  assert.equal(result.applied.status, "applied");
  assert.ok(target.segments < 8);
  assert.equal(world.meatChunks.length, 1);
  assert.equal(world.meatChunks[0].kind, "centipede-segment-chunk");
});

test("player grapple establishes reciprocal live back-mount state", () => {
  const world = makeWorld();
  const attacker = world.agents[0], victim = world.agents[1];
  attacker.segments = 3;
  attacker.traits.aggression = .8;
  attacker.traits.carnivory = .5;
  const result = issuePlayerCombatAction(world, 1, "grapple");
  assert.equal(result.status, "fired");
  assert.equal(result.applied.status, "applied");
  assert.equal(attacker.combatRiding.victimId, victim.id);
  assert.equal(victim.combatMount.riderId, attacker.id);
});

test("player mutual roll persists leverage across wrench inputs", () => {
  const world = makeWorld();
  const start = issuePlayerCombatAction(world, 1, "roll");
  assert.equal(start.status, "started");
  assert.equal(world.agents[0].combatRoll.partnerId, 2);
  assert.equal(world.agents[1].combatRoll.partnerId, 1);
  const wrench = issuePlayerCombatAction(world, 1, "wrench");
  assert.equal(wrench.status, "wrenched");
  assert.equal(world.agents[0].combatRoll.leverage, 68);
  assert.equal(world.agents[1].combatRoll.leverage, 68);
  assert.ok(world.agents[1].health > .8);
});

test("player jaw latch persists leverage and supports a decisive reversal", () => {
  const world = makeWorld();
  const start = issuePlayerCombatAction(world, 1, "jaw");
  assert.equal(start.status, "started");
  assert.ok(world.agents[0].combatJawLatch);
  const first = issuePlayerCombatAction(world, 1, "wrench");
  assert.equal(first.status, "wrenched");
  assert.equal(world.agents[0].combatJawLatch.leverage, 69);
  issuePlayerCombatAction(world, 1, "wrench");
  issuePlayerCombatAction(world, 1, "wrench");
  const finish = issuePlayerCombatAction(world, 1, "grapple-dash");
  assert.equal(finish.status, "reversal-mount");
  assert.equal(world.agents[0].combatRiding.victimId, 2);
  assert.equal(world.agents[1].combatMount.riderId, 1);
  assert.equal(world.agents[0].combatJawLatch, undefined);
});

test("mounted victim can struggle free through host-applied release commands", () => {
  const world = makeWorld();
  world.agents[0].segments = 3;
  world.agents[0].traits.aggression = .8;
  world.agents[0].traits.carnivory = .5;
  issuePlayerCombatAction(world, 1, "grapple");
  const escape = issuePlayerCombatAction(world, 2, "struggle");
  assert.equal(escape.status, "escaped");
  assert.equal(world.agents[0].combatRiding, undefined);
  assert.equal(world.agents[1].combatMount, undefined);
  assert.ok(world.agents[0].health > .8);
});


test("back mount advances phases and applies bounded autonomous gnaw damage", () => {
  const world = makeWorld();
  const attacker = world.agents[0], victim = world.agents[1];
  attacker.segments = 3;
  attacker.traits.aggression = .8;
  attacker.traits.carnivory = .5;
  issuePlayerCombatAction(world, 1, "grapple");
  const before = victim.health;
  advancePlayerCombat(world, 24);
  assert.equal(victim.combatMount.phase, "coiling");
  assert.ok(victim.health < before);
  assert.ok(victim.health > .8);
});

test("unresolved clinch contests expire instead of remaining latched forever", () => {
  const world = makeWorld();
  issuePlayerCombatAction(world, 1, "roll");
  advancePlayerCombat(world, 56);
  assert.equal(world.agents[0].combatRoll, undefined);
  assert.equal(world.agents[1].combatRoll, undefined);
  assert.equal(world.agents[0].grappling, undefined);
  assert.equal(world.agents[1].grappledBy, undefined);
});


test("mounted victim can scrape a rider free against the field boundary", () => {
  const world = makeWorld();
  const rider = world.agents[0], victim = world.agents[1];
  rider.segments = 3;
  rider.traits.aggression = .8;
  rider.traits.carnivory = .5;
  issuePlayerCombatAction(world, 1, "grapple");
  victim.x = 1;
  for (let tick = 0; tick < 66; tick++) advancePlayerCombat(world, 1);
  assert.equal(rider.combatRiding, undefined);
  assert.equal(victim.combatMount, undefined);
  assert.ok(rider.health > .8);
});


test("explicit player target lock is honoured and never silently retargets", () => {
  const world = makeWorld();
  world.agents.push({ id: 3, kind: "centipede", x: 42, y: 52, vx: 0, vy: 0, radius: 4,
    health: 1, injury: 0, energy: 1, traits: { attack: 1, damage: .4, defense: .5 } });
  assert.equal(setPlayerTarget(world, 1, 2), true);
  world.agents[1].x = 220;
  const attack = issuePlayerCombatAction(world, 1, "primary");
  assert.equal(attack.status, "target-out-of-range");
  assert.equal(world.agents[0].lockedTargetId, 2);
  assert.equal(setPlayerTarget(world, 1, 3), true);
  const retarget = issuePlayerCombatAction(world, 1, "primary");
  assert.equal(retarget.status, "fired");
  assert.equal(world.agents[2].lastAttacker, 1);
  assert.equal(setPlayerTarget(world, 1, 999), false);
});


test("autonomous clinch partner works leverage while player remains in the contest",()=>{
 const world=makeWorld();
 world.agents[0].playerControlled=true;
 issuePlayerCombatAction(world,1,"roll");
 const before=world.agents[0].combatRoll.leverage;
 advancePlayerCombat(world,1);
 const after=world.agents[0].combatRoll.leverage;
 assert.notEqual(after,before);
 assert.ok(world.agents[1].health>.8);
});


test("parry remains available when the explicitly locked opponent is distant", () => {
  const world = makeWorld();
  assert.equal(setPlayerTarget(world, 1, 2), true);
  world.agents[1].x = 220;
  const result = issuePlayerCombatAction(world, 1, "parry");
  assert.equal(result.status, "fired");
  assert.equal(world.agents[0].parryFrames, 54);
  assert.equal(world.agents[0].parryTargetId, 2);
});

test("confirmed player strikes register hit count and strengthen later combo moves", () => {
  const world = makeWorld();
  const first = issuePlayerCombatAction(world, 1, "primary");
  assert.ok(first.applied.hit.damage > 0);
  assert.equal(world.playerCombatStates["1"].combo.hits, 1);
  const firstMultiplier = first.command.data.damageMultiplier;
  advancePlayerCombat(world, 24);
  const second = issuePlayerCombatAction(world, 1, "primary");
  assert.ok(second.applied.hit.damage > 0);
  assert.equal(world.playerCombatStates["1"].combo.hits, 2);
  advancePlayerCombat(world, 24);
  const third = issuePlayerCombatAction(world, 1, "primary");
  assert.ok(third.applied.hit.damage > 0);
  assert.equal(world.playerCombatStates["1"].combo.hits, 3);
  assert.ok(third.command.data.damageMultiplier > firstMultiplier);
});

test("buffered primary attack automatically fires when recovery finishes", () => {
  const world = makeWorld();
  world.playerCombatStates = { "1": { tick:0, cooldowns:{primary:0}, timers:{attack:12,combo:0,comboWindow:0,parry:0,dashInvulnerability:0,feint:0,stun:0}, combo:{step:0,hits:0}, flags:{} } };
  const queued = issuePlayerCombatAction(world, 1, "primary", { chargeLevel:.7 });
  assert.equal(queued.status, "queued");
  assert.ok(world.playerCombatStates["1"].bufferedAction);
  advancePlayerCombat(world, 12);
  assert.equal(world.playerCombatStates["1"].bufferedAction, null);
  assert.equal(world.agents[0].attackAnim?.active, true);
  assert.equal(world.agents[1].lastAttacker, 1);
});
