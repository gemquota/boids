import test from "node:test";
import assert from "node:assert/strict";
import { createNetworkGenome, mutateNetworkGenome } from "../organisms/neural.js";
import { buildNeatFusion, evaluateNeatFusion, NEAT_FUSION_TYPES } from "../organisms/neural-fusion.js";
import { updateParallelFusion } from "../organisms/fusion.js";

const seeded = seed => {
  let value = seed >>> 0;
  return () => ((value = (value * 1664525 + 1013904223) >>> 0) / 0x100000000);
};

function parents() {
  const ledger = undefined;
  const a = createNetworkGenome({ inputs: 4, outputs: 3, random: seeded(11) });
  let b = createNetworkGenome({ inputs: 4, outputs: 3, random: seeded(29) });
  b = mutateNetworkGenome(b, { random: seeded(31), addConnectionRate: 1, addNodeRate: 1, weightRate: 0 });
  return { a, b, ledger };
}


test("parallel fusion lifecycle constructs a live controller for its designated leader", () => {
  const { a, b } = parents();
  const first = {
    id: 1, x: 100, y: 100, vx: 1, vy: 0, age: 1200, energy: 1.5,
    health: 1, mass: 1, radius: 2, traits: { maturity: 1, fusionAffinity: 0.5, coordination: 0.7 },
    segments: 4, segmentTrail: [{ x: 100, y: 100 }, { x: 92, y: 100 }],
    bodySegments: [{ x: 100, y: 100 }, { x: 96, y: 100 }], neural: a
  };
  const second = {
    ...first, id: 2, x: 106, segmentTrail: [{ x: 106, y: 100 }, { x: 98, y: 100 }],
    bodySegments: [{ x: 106, y: 100 }, { x: 102, y: 100 }], neural: b
  };
  const world = { agents: [first, second], tick: 0, fusions: [], nextFusionId: 1 };
  for (let tick = 0; tick < 361; tick++) {
    world.tick = tick;
    updateParallelFusion(world, 1);
  }
  const fusion = world.fusions[0];
  assert.ok(fusion?.neuralController);
  assert.deepEqual(fusion.neuralControllerMembers, [first.id, second.id]);
  assert.equal(fusion.leaderId, first.id);
  assert.equal(fusion.neuralController.type, "1A-parallel");
  assert.equal(typeof fusion.neuralController.evaluate, "function");
});

test("NEAT fusion exposes the five Boids anatomical topology identifiers", () => {
  assert.deepEqual(NEAT_FUSION_TYPES, [
    "1A-parallel", "1B-shared-trunk", "2C-hierarchical", "4C-serial", "7C-modular"
  ]);
});

test("all five NEAT fusion strategies evaluate variable-topology parent genomes", () => {
  const { a, b } = parents();
  const input = [0.2, 0.4, 0.6, 0.8];
  for (const type of NEAT_FUSION_TYPES) {
    const fusion = buildNeatFusion(type, a, b);
    const output = evaluateNeatFusion(fusion, input);
    assert.equal(output.length, 3, type);
    assert.ok(output.every(Number.isFinite), type);
  }
});

test("shared-trunk fusion merges homologous NEAT genes without mutating parents", () => {
  const { a, b } = parents();
  const beforeA = structuredClone(a);
  const beforeB = structuredClone(b);
  const fusion = buildNeatFusion("1B-shared-trunk", a, b);
  assert.ok(fusion.genome.nodes.length >= a.nodes.length);
  assert.ok(fusion.genome.connections.length >= a.connections.length);
  assert.deepEqual(a, beforeA);
  assert.deepEqual(b, beforeB);
});

test("shared-trunk rejects conflicting innovation identities instead of silently corrupting topology", () => {
  const a = createNetworkGenome({ inputs: 4, outputs: 2, random: seeded(1) });
  const b = createNetworkGenome({ inputs: 4, outputs: 2, random: seeded(2) });
  b.connections[0].destination += 1;
  assert.throws(() => buildNeatFusion("1B-shared-trunk", a, b), /conflicting node identities|homologous innovation identities/);
});

test("serial fusion routes the first controller outputs into the second controller inputs", () => {
  const { a, b } = parents();
  const serial = buildNeatFusion("4C-serial", a, b);
  const direct = b.nodes.filter(node => node.kind === "input").sort((x, y) => x.id - y.id);
  const first = serial.evaluate([0, 0, 0, 0]);
  const second = serial.evaluate([1, 1, 0, 0]);
  assert.equal(direct.length, 4);
  assert.ok(first.every(Number.isFinite) && second.every(Number.isFinite));
  assert.notDeepEqual(first, second);
});
