import test from "node:test";
import assert from "node:assert/strict";
import { requestCombatIntent } from "../organisms/combat.js";
import { updateCombat } from "../organisms/predation.js";
import {
  canParallelFuse,
  canSharedTrunkFuse,
  detachParallelFusion,
  parallelFusionSummary,
  updateParallelFusion,
  updateSharedTrunkFusion,
  updateSharedTrunkGeometry
} from "../organisms/fusion.js";

function agent(id, overrides = {}) {
  return {
    id, x: 100 + id * 2, y: 100, vx: 1, vy: 0,
    age: 1200, energy: 1.5, health: 1, mass: 1, radius: 2,
    traits: { maturity: 1, fusionAffinity: 0.5, coordination: 0.7 },
    segments: 4,
    segmentTrail: [{ x: 100 + id * 2, y: 100 }, { x: 92 + id * 2, y: 100 }],
    bodySegments: [{ x: 100 + id * 2, y: 100 }, { x: 96 + id * 2, y: 100 }],
    genome: "genome-" + id,
    ...overrides
  };
}

function world(agents) {
  return { agents, tick: 0, fusions: [], nextFusionId: 1 };
}

test("parallel fusion requires mature, healthy, compatible independent organisms", () => {
  const first = agent(1);
  const second = agent(2, { x: 106 });
  assert.equal(canParallelFuse(first, second, world([first, second])).ok, true);

  second.age = 100;
  assert.equal(canParallelFuse(first, second, world([first, second])).reason, "organism-not-mature");
  second.age = 1200;
  second.mass = 5;
  assert.equal(canParallelFuse(first, second, world([first, second])).reason, "mass-mismatch");
});

test("1A forms after sustained aligned contact and preserves both organism identities", () => {
  const first = agent(1);
  const second = agent(2, { x: 106 });
  const simulation = world([first, second]);
  const originalEnergy = [first.energy, second.energy];
  const originalGenomes = [first.genome, second.genome];

  for (let tick = 0; tick < 361; tick++) {
    simulation.tick = tick;
    updateParallelFusion(simulation, 1);
  }

  assert.equal(simulation.fusions.length, 1);
  const fusion = simulation.fusions[0];
  assert.equal(fusion.topology, "1A-parallel");
  assert.deepEqual(fusion.members, [1, 2]);
  assert.equal(fusion.anatomy.nodes.length, 2);
  assert.equal(fusion.anatomy.edges[0].type, "parallel-lateral-bridge");
  assert.equal(fusion.resourceMode, "independent");
  assert.equal(fusion.segmentOwnership, "individual");
  assert.equal(first.fusionRole, "leader");
  assert.equal(second.fusionRole, "follower");
  assert.equal(first.genome, originalGenomes[0]);
  assert.equal(second.genome, originalGenomes[1]);
  assert.notEqual(first.energy, originalEnergy[0]);
  assert.notEqual(second.energy, originalEnergy[1]);
  assert.ok(Math.hypot(first.x - second.x, first.y - second.y) < 10);
  assert.equal(parallelFusionSummary(simulation).members, 2);
});

test("parallel fusion rejects misaligned contact", () => {
  const first = agent(1);
  const second = agent(2, { x: 106, vx: -1, vy: 0 });
  const simulation = world([first, second]);

  for (let tick = 0; tick < 500; tick++) {
    simulation.tick = tick;
    updateParallelFusion(simulation, 1);
  }

  assert.equal(simulation.fusions.length, 0);
});

test("fusion detaches cleanly when a member dies", () => {
  const first = agent(1);
  const second = agent(2, { x: 106 });
  const simulation = world([first, second]);

  for (let tick = 0; tick < 361; tick++) updateParallelFusion(simulation, 1);
  const fusionId = simulation.fusions[0].id;
  second.dead = true;
  const result = updateParallelFusion(simulation, 1);

  assert.equal(result.detached, 1);
  assert.equal(simulation.fusions.length, 0);
  assert.equal(first.fusionId ?? null, null);
  assert.equal(detachParallelFusion(simulation, fusionId), false);
  assert.equal(simulation.fusionEvents.at(-1).reason, "member-unavailable");
});

test("parallel fusion gives each member a bounded mutual-defence benefit", () => {
  const damageTaken = fused => {
    const attacker = agent(10, {
      x: 100, y: 100, bodySegments: [],
      traits: { aggression: 0, carnivory: 0, attack: 1, damage: 1, attackSpeed: 1, defense: 1 }
    });
    const target = agent(11, {
      x: 103, y: 100, bodySegments: [],
      traits: { aggression: 0, carnivory: 0, attack: 1, damage: 1, attackSpeed: 1, defense: 1 },
      fusionId: fused ? 7 : null,
      fusionTopology: fused ? "1A-parallel" : null
    });
    const simulation = { agents: [attacker, target], width: 500, height: 500, tick: 1 };
    requestCombatIntent(attacker, target, "defense", 1, 10);
    updateCombat(simulation, 1, { random: () => 0.5 });
    return 1 - target.health;
  };

  assert.ok(damageTaken(true) < damageTaken(false));
});

test("parallel positioning keeps the follower inside world bounds", () => {
  const first = agent(1, { x: 2, y: 2 });
  const second = agent(2, { x: 6, y: 2 });
  const simulation = world([first, second]);
  simulation.width = 100;
  simulation.height = 100;

  for (let tick = 0; tick < 361; tick++) updateParallelFusion(simulation, 1);

  assert.ok(second.x >= second.radius * 1.5);
  assert.ok(second.y >= second.radius * 1.5);
  assert.ok(second.x <= simulation.width - second.radius * 1.5);
  assert.ok(second.y <= simulation.height - second.radius * 1.5);
});

test("fusion architecture genes distinguish parallel and shared-trunk topologies", () => {
  const traits = { maturity: 1, fusionAffinity: 0.5, coordination: 0.7, fusionArchitecture: 0.5 };
  const first = agent(1, { traits });
  const second = agent(2, { x: 106, traits: { ...traits } });
  const simulation = world([first, second]);

  assert.equal(canParallelFuse(first, second, simulation).reason, "different-fusion-architecture");
  assert.equal(canSharedTrunkFuse(first, second, simulation).ok, true);
});

test("1B retains two original heads while assigning one shared trunk without duplicated segments", () => {
  const traits = { maturity: 1, fusionAffinity: 0.5, coordination: 0.7, fusionArchitecture: 0.5 };
  const first = agent(1, { traits });
  const second = agent(2, { x: 106, traits: { ...traits } });
  const simulation = world([first, second]);

  for (let tick = 0; tick < 361; tick++) {
    simulation.tick = tick;
    updateSharedTrunkFusion(simulation, 1);
    updateSharedTrunkGeometry(simulation);
  }

  assert.equal(simulation.fusions.length, 1);
  const fusion = simulation.fusions[0];
  assert.equal(fusion.topology, "1B-shared-trunk");
  assert.deepEqual(fusion.members, [1, 2]);
  assert.equal(fusion.anatomy.nodes.filter(node => node.role === "original-head").length, 2);
  assert.equal(fusion.anatomy.edges.length, 2);
  assert.equal(fusion.sharedTrunk.ownerType, "fusion-component");
  assert.equal(fusion.sharedTrunk.segmentCount, first.bodySegments.length);
  assert.equal(first.bodySegments.length, 4);
  assert.equal(second.bodySegments.length, 1);
  assert.equal(first.fusionRenderSegments, 4);
  assert.equal(second.fusionRenderSegments, 1);
  assert.equal(fusion.sharedTrunk.segmentOwners.length, 3);
  assert.ok(fusion.sharedTrunk.segmentOwners.every(id => fusion.members.includes(id)));
});

test("shared-trunk fusion detaches and restores independent body rendering when a member dies", () => {
  const traits = { maturity: 1, fusionAffinity: 0.5, coordination: 0.7, fusionArchitecture: 0.5 };
  const first = agent(1, { traits });
  const second = agent(2, { x: 106, traits: { ...traits } });
  const simulation = world([first, second]);

  for (let tick = 0; tick < 361; tick++) {
    updateSharedTrunkFusion(simulation, 1);
    updateSharedTrunkGeometry(simulation);
  }

  second.dead = true;
  const result = updateSharedTrunkFusion(simulation, 1);
  assert.equal(result.detached, 1);
  assert.equal(simulation.fusions.length, 0);
  assert.equal(first.fusionRenderSegments ?? null, null);
  assert.equal(second.fusionRenderSegments ?? null, null);
});
