import test from "node:test";
import assert from "node:assert/strict";
import { applyCombatCommands, createCombatHostState } from "../combat/host-adapter.js";
import { COMBAT_PORT_API, createCombatCommand } from "../combat/adapter-contract.js";

const world = () => ({ tick: 42, width:100, height:100, agents: [
  { id: 1, x: 0, y: 0, vx: 0, vy: 0, health: 1, injury: 0 },
  { id: 2, x: 3, y: 4, vx: 0, vy: 0, health: 1, injury: 0 }
] });

test("grapple damage applies health and injury to the validated target", () => {
  const w = world(), command = createCombatCommand("grapple-damage", 1, 2, { amount: .25 });
  const result = applyCombatCommands(w, [command]);
  assert.equal(result.results[0].status, "applied");
  assert.equal(w.agents[1].health, .75);
  assert.equal(w.agents[1].injury, .2);
  assert.equal(w.agents[1].lastAttacker, 1);
});

test("lethal grapple damage is handed to the host predation death lifecycle", () => {
  const w = world(), command = createCombatCommand("grapple-damage", 1, 2, { amount: 2 });
  applyCombatCommands(w, [command]);
  assert.equal(w.agents[1].health, 0);
  assert.equal(w.agents[1].pendingCombatDeath, true);
  assert.notEqual(w.agents[1].dead, true);
  assert.equal(w.agents[1].deathTick, undefined);
  assert.equal(w.agents[1].lastAttacker, 1);
});

test("stable command IDs make retries idempotent", () => {
  const w = world(), host = createCombatHostState();
  const command = { ...createCombatCommand("grapple-damage", 1, 2, { amount: .2 }), id: "cmd-1" };
  applyCombatCommands(w, [command], host);
  const retry = applyCombatCommands(w, [command], host);
  assert.equal(retry.results[0].status, "duplicate");
  assert.equal(w.agents[1].health, .8);
});

test("stale actors and targets are rejected without mutation", () => {
  const w = world();
  const result = applyCombatCommands(w, [createCombatCommand("grapple-damage", 9, 2, { amount: .5 })]);
  assert.equal(result.results[0].status, "stale");
  assert.equal(w.agents[1].health, 1);
});

test("throw commands apply bounded launch, damage and stun", () => {
  const w = world();
  const command = createCombatCommand("grapple-throw", 1, 2, {
    damage: .2, velocity: { x: 6, y: 8 }, vz: 2, stunFrames: 80
  });
  applyCombatCommands(w, [command]);
  assert.equal(w.agents[1].health, .8);
  assert.equal(w.agents[1].vx, 6);
  assert.equal(w.agents[1].vy, 8);
  assert.equal(w.agents[1].vz, 2);
  assert.equal(w.agents[1].combatStun, 80);
});

test("unknown command types are explicitly unsupported", () => {
  const w = world();
  const result = applyCombatCommands(w, [{ api: COMBAT_PORT_API, type: "teleport", actorId: "1", targetId: "2", data: {} }]);
  assert.equal(result.results[0].status, "unsupported");
  assert.equal(w.agents[1].x, 3);
});

test("segment-sever command records a detached chunk and updates the validated target", () => {
  const w = world();
  const target = w.agents[1];
  target.segments = 8;
  target.mass = 1.6;
  target.bodySegments = Array.from({ length: 8 }, (_, i) => ({ x: 3 - i, y: 4, angle: 0 }));
  const host = createCombatHostState();
  const command = { ...createCombatCommand("segment-sever", 1, 2, { segments: 2, cause: "tail-hook" }), id: "sever-1" };
  const result = applyCombatCommands(w, [command], host);
  assert.equal(result.results[0].status, "applied");
  assert.equal(target.segments, 6);
  assert.equal(target.bodySegments.length, 6);
  assert.equal(w.meatChunks.length, 1);
  assert.equal(w.meatChunks[0].kind, "centipede-segment-chunk");
  assert.equal(w.meatChunks[0].segments, 2);
  assert.equal(w.meatChunks[0].mass, w.meatChunks[0].initialMass);
  assert.ok(Number.isFinite(w.meatChunks[0].radius));
  applyCombatCommands(w, [command], host);
  assert.equal(w.meatChunks.length, 1);
});

import { createGrappleState, startBackMount, releaseBackMount, startMutualRoll, startJawLatch } from "../combat/grappling.js";

test("back-mount commands create reciprocal organism links and release clears both sides", () => {
  const w = world();
  const start = startBackMount(createGrappleState(), 1, 2, { phase: "coiling" });
  assert.equal(applyCombatCommands(w, start.commands).results[0].status, "applied");
  assert.equal(w.agents[0].grappling, 2);
  assert.equal(w.agents[1].grappledBy, 1);
  assert.equal(w.agents[0].combatRiding.victimId, 2);
  assert.equal(w.agents[1].combatMount.riderId, 1);
  const release = releaseBackMount(start.state, 2, false);
  assert.equal(applyCombatCommands(w, release.commands).results[0].status, "applied");
  assert.equal(w.agents[0].combatRiding, undefined);
  assert.equal(w.agents[1].combatMount, undefined);
  assert.equal(w.agents[0].grappling, undefined);
  assert.equal(w.agents[1].grappledBy, undefined);
});

test("mutual-roll and jaw-latch commands store reciprocal links on both organisms", () => {
  const w = world();
  const roll = startMutualRoll(createGrappleState(), 1, 2);
  assert.equal(applyCombatCommands(w, roll.commands).results[0].status, "applied");
  assert.equal(w.agents[0].combatRoll.partnerId, 2);
  assert.equal(w.agents[1].combatRoll.partnerId, 1);

  const w2 = world();
  const jaw = startJawLatch(createGrappleState(), 1, 2);
  assert.equal(applyCombatCommands(w2, jaw.commands).results[0].status, "applied");
  assert.equal(w2.agents[0].combatJawLatch.partnerId, 2);
  assert.equal(w2.agents[1].combatJawLatch.partnerId, 1);
});

test("player attack is parried by an active, correctly targeted defence window", () => {
  const w = world();
  const [attacker, defender] = w.agents;
  Object.assign(attacker, { kind:"centipede", radius:4, heading:0, traits:{attack:1,damage:.6} });
  Object.assign(defender, { kind:"centipede", radius:4, parryFrames:8, parryTargetId:1, traits:{defense:1} });
  const command = createCombatCommand("attack-start", 1, 2, {
    variant:"fang-slash", duration:18, damageMultiplier:1, reachMultiplier:1, chargeLevel:0
  });
  const result = applyCombatCommands(w, [command]);
  assert.equal(result.results[0].status, "applied");
  assert.equal(result.results[0].hit.parried, true);
  assert.equal(defender.health, 1);
  assert.equal(defender.parryFrames, 0);
  assert.equal(defender.parrySuccesses, 1);
  assert.ok(attacker.combatStun >= 26);
  assert.equal(defender.parryRiposteUntilTick, 132);
  assert.ok(w.combatEvents.some(event => event.type === "PLAYER_PARRY"));
});

test("player attack respects dash invulnerability instead of applying damage", () => {
  const w = world();
  const [attacker, defender] = w.agents;
  Object.assign(attacker, { kind:"centipede", radius:4, heading:0, traits:{attack:1,damage:.6} });
  Object.assign(defender, { kind:"centipede", radius:4, combatInvulnerability:5 });
  const command = createCombatCommand("attack-start", 1, 2, {
    variant:"fang-slash", duration:18, damageMultiplier:1, reachMultiplier:1, chargeLevel:0
  });
  const result = applyCombatCommands(w, [command]);
  assert.equal(result.results[0].hit.dodged, true);
  assert.equal(defender.health, 1);
  assert.equal(defender.dodgeSuccesses, 1);
  assert.ok(w.combatEvents.some(event => event.type === "PLAYER_DODGE"));
});

import { updateCombat } from "../organisms/predation.js";

test("lethal combat command is finalized by predation with death and carcass attribution", () => {
  const w = world();
  const command = createCombatCommand("grapple-damage", 1, 2, { amount: 2 });
  applyCombatCommands(w, [command]);
  assert.equal(w.agents[1].dead, undefined);
  updateCombat(w, 1, { random:() => .99 });
  assert.equal(w.agents[1].dead, true);
  assert.equal(w.agents[1].deathTick, 42);
  assert.equal(w.agents[1].consumedBy, 1);
  assert.equal(w.deaths, 1);
});

test("a successful defensive parry prevents a back mount from establishing", () => {
  const w = world();
  const [attacker, defender] = w.agents;
  Object.assign(attacker, { kind:"centipede", segments:4 });
  Object.assign(defender, { kind:"centipede", parryFrames:6, parryTargetId:1 });
  const command = createCombatCommand("back-mount-start", 1, 2, { phase:"scramble", latchTimer:34 });
  const result = applyCombatCommands(w, [command]);
  assert.equal(result.results[0].status, "rejected");
  assert.equal(defender.combatMount, undefined);
  assert.equal(attacker.combatRiding, undefined);
  assert.equal(defender.parrySuccesses, 1);
});

import { stepWorld } from "../core/simulation.js";

test("pending combat deaths stop moving and are finalized by predation on the same tick", () => {
  const w = { tick:0, width:100, height:100, deaths:0, agents:[
    { id:1, x:10, y:10, vx:1, vy:0, energy:1, age:0, health:1, traits:{speed:1,metabolism:1} },
    { id:2, x:20, y:10, vx:1, vy:0, energy:1, age:0, health:0, pendingCombatDeath:true, lastAttacker:1, traits:{speed:1,metabolism:1} }
  ] };
  stepWorld(w, 1, { reproduction:false, energyCost:() => 0, behaviour:() => ({turn:0,thrust:1}) });
  const target = w.agents[1];
  assert.equal(target.dead, undefined);
  assert.equal(target.x, 20);
  assert.equal(target.vx, 0);
  updateCombat(w, 1, { random:() => .99 });
  assert.equal(target.dead, true);
  assert.equal(target.deathTick, 1);
  assert.equal(w.deaths, 1);
});
