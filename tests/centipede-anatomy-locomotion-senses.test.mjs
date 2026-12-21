import test from "node:test";
import assert from "node:assert/strict";
import { metachronalLegPose, centipedeAppendageGeometry } from "../organisms/centipede-anatomy.js";
import { advanceGroundedFoot, buildGroundedLegTargets } from "../organisms/centipede-locomotion.js";
import { sampleCentipedeAntennae } from "../organisms/centipede-senses.js";

test("metachronal gait alternates planted stance and lifted recovery", () => {
  const stance = metachronalLegPose(0.2);
  const swing = metachronalLegPose(5.2);
  assert.equal(stance.footContact, true);
  assert.equal(stance.lift, 0);
  assert.equal(swing.footContact, false);
  assert.ok(swing.lift > 0);
});

test("appendage geometry scales with body segments and remains finite", () => {
  const agent = {
    id: 7, x: 10, y: 20, vx: 1, vy: 0, radius: 3, segments: 12,
    traits: { legCount: 2, legLength: 1.2, antennaLength: 1.1 },
    bodySegments: Array.from({ length: 12 }, (_, i) => ({ x: 10 - i * 2, y: 20, angle: 0 }))
  };
  const geometry = centipedeAppendageGeometry(agent, 30);
  assert.equal(geometry.legs.length, 11 * 2 * 2);
  assert.equal(geometry.antennae.length, 2);
  assert.equal(geometry.forcipules.length, 2);
  assert.ok(geometry.legs.every(leg => leg.points.flat().every(Number.isFinite)));
});

test("grounded feet sample terrain height and retain a planted anchor", () => {
  const terrain = (x, y) => ({ height: x * 0.01 + y * 0.02, slopeX: 1, slopeY: 2, traction: 0.7, material: "rock" });
  const first = advanceGroundedFoot({
    anchor: { x: 10, y: 20 }, heading: 0, side: 1, phase: 0.1,
    sampleTerrain: terrain, strideLength: 2
  });
  const second = advanceGroundedFoot({
    anchor: { x: 100, y: 100 }, heading: 0, side: 1, phase: 0.2,
    previous: first, sampleTerrain: terrain, strideLength: 2
  });
  assert.equal(second.x, first.x);
  assert.equal(second.y, first.y);
  assert.ok(Number.isFinite(second.z));
  assert.equal(second.material, "rock");
  assert.ok(second.normal.z > 0);
});

test("grounded leg target builder creates paired terrain-aware targets", () => {
  const feet = buildGroundedLegTargets({
    segments: [{ x: 5, y: 6, angle: 0, radius: 2 }, { x: 2, y: 6, angle: 0, radius: 2 }],
    tick: 3, sampleTerrain: () => ({ height: 4, traction: 0.9 })
  });
  assert.equal(feet.length, 4);
  assert.ok(feet.every(foot => Number.isFinite(foot.z) && foot.hip && foot.knee));
});

test("antennae report bilateral contact and a bounded chemical gradient", () => {
  const agent = { id: 1, x: 0, y: 0, vx: 1, vy: 0, traits: { antennaLength: 1 } };
  const targets = [
    { id: 2, x: 8, y: -1, radius: 3, kind: "centipede" },
    { id: -1, x: 12, y: 2, radius: 4, kind: "plant", traits: { leafSize: 2 } }
  ];
  const inputs = sampleCentipedeAntennae(agent, targets, { range: 28, dt: 1 });
  assert.equal(inputs.length, 4);
  assert.ok(inputs.every(value => Number.isFinite(value) && value >= -1 && value <= 1));
  assert.ok(inputs[0] > 0);
  assert.ok(agent.chemicalMemory);
});
