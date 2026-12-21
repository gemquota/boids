import test from "node:test";
import assert from "node:assert/strict";
import { createTailHookCommand } from "../combat/tail-hook.js";

const attacker = { id: 1, x: 28, y: 20, radius: 3 };
const target = {
  id: 2, kind: "centipede", segments: 10, radius: 3,
  bodySegments: Array.from({ length: 10 }, (_, i) => ({ x: 100 - i * 8, y: 20 }))
};

test("tail-hook creates a deterministic command for a qualifying posterior contact", () => {
  const command = createTailHookCommand({ attacker, target, damage: .3, tick: 12, reach: 4 });
  assert.equal(command.type, "tail-hook");
  assert.equal(command.data.segmentIndex, 9);
  assert.equal(command.data.segments, 3);
  assert.equal(command.id, "tail-hook:12:1:2:9");
});

test("head and trunk contact cannot create tail-hook commands", () => {
  assert.equal(createTailHookCommand({
    attacker: { ...attacker, x: 100 }, target, damage: 1, reach: 4
  }), null);
  assert.equal(createTailHookCommand({
    attacker: { ...attacker, x: 76 }, target, damage: 1, reach: 4
  }), null);
});

test("weak, distant, dead and non-centipede targets are rejected", () => {
  assert.equal(createTailHookCommand({ attacker, target, damage: .09, reach: 4 }), null);
  assert.equal(createTailHookCommand({ attacker: { ...attacker, x: 40 }, target, damage: .3, reach: 1 }), null);
  assert.equal(createTailHookCommand({ attacker, target: { ...target, dead: true }, damage: .3, reach: 4 }), null);
  assert.equal(createTailHookCommand({ attacker, target: { ...target, kind: "boid" }, damage: .3, reach: 4 }), null);
});

import { applyCombatCommands, createCombatHostState } from "../combat/host-adapter.js";

test("host revalidates tail-hook geometry and sends detached tissue into meatChunks", () => {
  const actor = { id: 1, x: 28, y: 20, radius: 3, vx: 2, vy: 0 };
  const victim = {
    id: 2, x: 100, y: 20, radius: 3, kind: "centipede", segments: 10, mass: 1.8,
    bodySegments: Array.from({ length: 10 }, (_, i) => ({ x: 100 - i * 8, y: 20 }))
  };
  const world = { tick: 12, agents: [actor, victim] };
  const host = createCombatHostState();
  const command = createTailHookCommand({ attacker: actor, target: victim, damage: .3, tick: 12, reach: 4 });
  const result = applyCombatCommands(world, [command], host);
  assert.equal(result.results[0].status, "applied");
  assert.equal(victim.segments, 7);
  assert.equal(world.meatChunks.length, 1);
  assert.equal(world.meatChunks[0].kind, "centipede-segment-chunk");
  assert.equal(world.meatChunks[0].segments, 3);
  assert.ok(victim.regrowth);
  applyCombatCommands(world, [command], host);
  assert.equal(world.meatChunks.length, 1);
  assert.equal(victim.segments, 7);
});

test("host rejects forged segment indices and stale geometry without mutation", () => {
  const actor = { id: 1, x: 28, y: 20, radius: 3 };
  const victim = {
    id: 2, x: 100, y: 20, radius: 3, kind: "centipede", segments: 10, mass: 1.8,
    bodySegments: Array.from({ length: 10 }, (_, i) => ({ x: 100 - i * 8, y: 20 }))
  };
  const world = { tick: 12, agents: [actor, victim] };
  const host = createCombatHostState();
  const command = createTailHookCommand({ attacker: actor, target: victim, damage: .3, tick: 12, reach: 4 });
  command.data.segmentIndex = 2;
  const result = applyCombatCommands(world, [command], host);
  assert.equal(result.results[0].status, "rejected");
  assert.equal(victim.segments, 10);
  assert.equal(world.meatChunks, undefined);
});
