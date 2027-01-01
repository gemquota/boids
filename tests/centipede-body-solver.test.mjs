import test from "node:test";
import assert from "node:assert/strict";
import { updateCentipedeBodies, solveSegmentDistanceConstraint } from "../organisms/centipedes_advanced.js";

function makeAgent(id, x, y, segments = 24) {
  return {
    id, x, y, vx: 1, vy: 0, radius: 3, mass: 2, segments, massScale: 1,
    traits: { bodyFlexibility: 1, defense: 1, attack: 1 },
    phenotype: { radius: 3, segmentSpacingScale: 1, segmentUniformity: .85, regionalGrowth: 1 },
    segmentTrail: Array.from({ length: segments * 3 }, (_, i) => ({ x: x - i * 1.7, y }))
  };
}

test("advanced body solver builds finite articulated chains at requested segment counts", () => {
  const agent = makeAgent(1, 100, 100, 48);
  updateCentipedeBodies([agent], { width: 1200, height: 800, tick: 10, dt: 1 });
  assert.equal(agent.bodySegments.length, 48);
  assert.ok(agent.bodySegments.every(point => Number.isFinite(point.x) && Number.isFinite(point.y)));
  assert.equal(agent.bodySegments[0].x, agent.x);
  assert.equal(agent.bodySegments[0].y, agent.y);
});

test("advanced body solver resolves inter-organism body contact into impact state", () => {
  const a = makeAgent(1, 100, 100, 24);
  const b = makeAgent(2, 103, 100, 24);
  a.vx = 1; b.vx = -1;
  updateCentipedeBodies([a, b], { width: 1200, height: 800, tick: 11, dt: 1 });
  assert.ok(a.lastContact || b.lastContact || a.lastImpact || b.lastImpact);
  assert.ok(Number.isFinite(a.vx) && Number.isFinite(b.vx));
  const headGap = Math.hypot(a.x - b.x, a.y - b.y);
  assert.ok(headGap > 4.7, `expected post-constraint contact projection to reduce head penetration, gap=${headGap}`);
  assert.ok([...a.bodySegments, ...b.bodySegments].every(point =>
    Number.isFinite(point.x) && Number.isFinite(point.y)
  ));
});

test("centipede gait produces visible travelling lateral undulation", () => {
  const agent = makeAgent(3, 100, 100, 64);
  updateCentipedeBodies([agent], {
    width: 1200, height: 800, tick: 37,
    undulationFrequency: .12, undulationAmplitude: .32, dt: 1
  });
  const lateralExcursion = Math.max(...agent.bodySegments.slice(4).map(point => Math.abs(point.y - 100)));
  assert.ok(lateralExcursion > .2, `expected visible body wave, got ${lateralExcursion}`);
  assert.ok(agent.bodySegments.every(point => Number.isFinite(point.x) && Number.isFinite(point.y)));
});


test("articulated link constraints distribute correction without moving the anchored head", () => {
  const head = { x: 0, y: 0 };
  const middle = { x: 18, y: 0 };
  const tail = { x: 36, y: 0 };
  const initialHead = { ...head };
  const before = Math.hypot(middle.x - head.x, middle.y - head.y);
  for (let i = 0; i < 5; i++) {
    solveSegmentDistanceConstraint(head, middle, 9, 11, 0, 0.5);
    solveSegmentDistanceConstraint(middle, tail, 9, 11, 0.5, 0.5);
  }
  assert.deepEqual(head, initialHead);
  assert.ok(Math.hypot(middle.x - head.x, middle.y - head.y) < before);
  assert.ok(Math.hypot(middle.x - tail.x, middle.y - tail.y) <= 11.01);
  assert.ok(Number.isFinite(middle.x) && Number.isFinite(tail.x));
});


test("bend constraints apply bounded partial correction without collapsing a curved chain", () => {
  const a = { x: 0, y: 0 };
  const b = { x: 20, y: 0 };
  const moved = solveSegmentDistanceConstraint(a, b, 9, 11, 0.5, 0.5, 0.2);
  assert.ok(moved > 0);
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) < 20);
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) > 11);
});
