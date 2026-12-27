import test from "node:test";
import assert from "node:assert/strict";
import { SCENARIO_TOPOLOGIES, applyScenarioTopology, scenarioTopology } from "../labs/scenario-lab.js";

test("Scenario Lab exposes the five canonical topology IDs", () => {
  assert.deepEqual(SCENARIO_TOPOLOGIES.map(x => x.id), ["1A", "1B", "2C", "4C", "7C"]);
  for (const item of SCENARIO_TOPOLOGIES) assert.ok(item.name && item.description);
});

test("each topology repositions living fauna and flora without changing identity or counts", () => {
  for (const topology of SCENARIO_TOPOLOGIES) {
    const world = { tick: 12, agents: Array.from({ length: 32 }, (_, id) => ({ id, x: 0, y: 0, vx: 4, vy: 3, radius: 3, activity: "feeding" })).concat([{ id: 99, dead: true, x: 7, y: 8 }]) };
    const habitat = { width: 640, height: 360, plants: Array.from({ length: 13 }, (_, id) => ({ id, x: 0, y: 0 })) };
    const beforeIds = world.agents.map(x => x.id), beforePlantIds = habitat.plants.map(x => x.id);
    const result = applyScenarioTopology(world, habitat, topology.id);
    assert.equal(result.ok, true);
    assert.equal(result.scenario.agents, 32);
    assert.equal(result.scenario.plants, 13);
    assert.deepEqual(world.agents.map(x => x.id), beforeIds);
    assert.deepEqual(habitat.plants.map(x => x.id), beforePlantIds);
    for (const a of world.agents.filter(x => !x.dead)) {
      assert.ok(a.x >= 0 && a.x <= 640 && a.y >= 0 && a.y <= 360);
      assert.equal(a.vx, 0); assert.equal(a.vy, 0); assert.equal(a.activity, null);
    }
    assert.equal(world.agents.find(x => x.dead).x, 7);
    assert.equal(world.scenario.id, topology.id);
  }
});

test("unknown topology is rejected without mutating the world", () => {
  const world = { tick: 1, agents: [{ id: 1, x: 12, y: 13 }] };
  const result = applyScenarioTopology(world, { width: 100, height: 100, plants: [] }, "NOPE");
  assert.equal(result.ok, false);
  assert.equal(world.agents[0].x, 12);
  assert.equal(world.scenario, undefined);
  assert.equal(scenarioTopology("NOPE"), null);
});

test("topology placement keeps aquatic and terrestrial plant guilds in matching habitat cells", () => {
  const world = { tick: 0, agents: [] };
  const habitat = {
    width: 200, height: 100, cols: 2, rows: 1,
    fields: [{ water: false, salinity: 0 }, { water: true, salinity: .1 }],
    plants: [{ id: 1, guild: "tide-reed", x: 10, y: 50 }, { id: 2, guild: "oak", x: 20, y: 50 }]
  };
  const result = applyScenarioTopology(world, habitat, "1B");
  assert.equal(result.ok, true);
  const reed = habitat.plants[0], oak = habitat.plants[1];
  const reedCell = Math.floor(reed.x / habitat.width * habitat.cols);
  const oakCell = Math.floor(oak.x / habitat.width * habitat.cols);
  assert.equal(habitat.fields[reedCell].water, true);
  assert.equal(habitat.fields[oakCell].water, false);
});

test("topology changes translate articulated trails instead of collapsing the body", () => {
  const trail = [{ x: 20, y: 20 }, { x: 12, y: 20 }, { x: 4, y: 20 }];
  const world = { agents: [{ id: 1, x: 20, y: 20, vx: 1, vy: 0, radius: 3, segments: 3, segmentTrail: trail, groundedFeet: [{ x: 1 }], footAnchors: [{ x: 2 }] }] };
  const habitat = { width: 300, height: 200, plants: [] };
  applyScenarioTopology(world, habitat, "4C");
  const agent = world.agents[0];
  assert.equal(agent.segmentTrail.length, 3);
  assert.equal(agent.segmentTrail[0].x - agent.segmentTrail[2].x, 16);
  assert.deepEqual(agent.groundedFeet, []);
  assert.deepEqual(agent.footAnchors, []);
});

test("topology changes clear reciprocal combat links and stale target locks", () => {
  const world = { agents: [
    { id: 1, x: 10, y: 10, radius: 3, combatMount: { targetId: 2 }, lockedTargetId: 2, attackState: { active: true } },
    { id: 2, x: 20, y: 20, radius: 3, combatRiding: { hostId: 1 }, grappledBy: 1 }
  ] };
  applyScenarioTopology(world, { width: 200, height: 120, plants: [] }, "2C");
  for (const agent of world.agents) {
    assert.equal(agent.combatMount, undefined);
    assert.equal(agent.combatRiding, undefined);
    assert.equal(agent.grappledBy, undefined);
    assert.equal(agent.lockedTargetId, null);
    assert.equal(agent.attackState, undefined);
  }
});

test("topology changes cancel stale arena rounds and player action buffers", () => {
  const world = { arena: { status: "active", playerId: 1, opponentId: 2 }, playerCombatStates: { "1": { charge: 1 } }, agents: [{ id: 1, x: 10, y: 10, radius: 3 }, { id: 2, x: 20, y: 20, radius: 3 }] };
  applyScenarioTopology(world, { width: 200, height: 120, plants: [] }, "7C");
  assert.equal(world.arena, null);
  assert.deepEqual(world.playerCombatStates, {});
});
