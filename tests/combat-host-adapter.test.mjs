import test from "node:test";
import assert from "node:assert/strict";
import { applyCombatCommands, createCombatHostState } from "../combat/host-adapter.js";
import { COMBAT_PORT_API, createCombatCommand } from "../combat/adapter-contract.js";

const world = () => ({ tick: 42, agents: [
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

test("lethal grapple damage records the existing Boids death fields", () => {
  const w = world(), command = createCombatCommand("grapple-damage", 1, 2, { amount: 2 });
  applyCombatCommands(w, [command]);
  assert.equal(w.agents[1].dead, true);
  assert.equal(w.agents[1].deathTick, 42);
  assert.equal(w.agents[1].consumedBy, 1);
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
