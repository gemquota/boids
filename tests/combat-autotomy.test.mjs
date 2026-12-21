import test from "node:test";
import assert from "node:assert/strict";
import { severCentipedeTail, advanceCentipedeRegrowth } from "../combat/autotomy.js";

function centipede() {
  return {
    id: 7, x: 10, y: 20, mass: 1.7, segments: 9, energy: 1, health: 1,
    bodySegments: Array.from({ length: 9 }, (_, i) => ({ x: 10 - i * 2, y: 20, angle: Math.PI }))
  };
}

test("autotomy removes only tail segments and emits a detached chunk snapshot", () => {
  const agent = centipede();
  const result = severCentipedeTail(agent, 3, 120, "predator");
  assert.equal(result.status, "severed");
  assert.equal(result.remaining, 6);
  assert.equal(agent.segments, 6);
  assert.equal(agent.bodySegments.length, 6);
  assert.equal(result.detached.segments, 3);
  assert.equal(result.detached.points[0].sourceIndex, 6);
  assert.equal(result.detached.parentId, 7);
  assert.equal(agent.regrowth.cause, "predator");
});

test("autotomy cannot remove the head or affect dead organisms", () => {
  const agent = centipede();
  assert.equal(severCentipedeTail(agent, 99).remaining, 1);
  agent.dead = true;
  assert.equal(severCentipedeTail(agent, 2).status, "invalid");
});

test("regrowth restores segment count gradually under energy and health limits", () => {
  const agent = centipede();
  severCentipedeTail(agent, 4, 50);
  const reduced = agent.segments;
  const first = advanceCentipedeRegrowth(agent, 1);
  assert.equal(agent.segments, reduced);
  assert.equal(first.active, true);
  for (let i = 0; i < 2000 && agent.regrowth; i++) advanceCentipedeRegrowth(agent, 1);
  assert.equal(agent.segments, 9);
  assert.equal(agent.mass, 1.7);
  assert.equal(agent.regrowth, null);
});

test("regrowth pauses for dead, starved or injured organisms and never overshoots", () => {
  const agent = centipede();
  severCentipedeTail(agent, 2);
  const mass = agent.mass;
  agent.energy = 0;
  advanceCentipedeRegrowth(agent, 100);
  assert.equal(agent.mass, mass);
  agent.energy = 1;
  agent.health = 0.1;
  advanceCentipedeRegrowth(agent, 100);
  assert.ok(agent.mass < 1.7);
  agent.health = 1;
  for (let i = 0; i < 10000 && agent.regrowth; i++) advanceCentipedeRegrowth(agent, 10);
  assert.equal(agent.mass, 1.7);
});
