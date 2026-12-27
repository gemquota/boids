import test from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../labs/observatory.js";

test("observatory reports cross-system fauna, flora, combat and scenario metrics read-only", () => {
  const world = { tick: 42, births: 7, deaths: 2, totalPredation: 3, totalKills: 1, combat: { hits: 9, kills: 1 }, scenario: { id: "7C" }, agents: [
    { id: 1, energy: 2, age: 4, vx: 3, vy: 4, health: .8, injury: .2, combatMount: { targetId: 2 } },
    { id: 2, energy: 1, age: 6, vx: 0, vy: 2, health: .9 },
    { id: 3, dead: true }
  ] };
  const habitat = { plants: [{ guild: "fern", nodes: [{}, {}] }, { guild: "fern", nodes: [{}] }, { guild: "reed", nodes: [] }], spores: [{}, {}], seedBank: [{}] };
  const result = summarize(world, habitat);
  assert.equal(result.population, 2);
  assert.equal(result.corpses, 1);
  assert.equal(result.plantNodes, 3);
  assert.deepEqual(result.guildCounts, { fern: 2, reed: 1 });
  assert.equal(result.dormantSeeds, 1);
  assert.equal(result.plantSpores, 2);
  assert.equal(result.activeGrapples, 1);
  assert.equal(result.combatHits, 9);
  assert.equal(result.scenario.id, "7C");
  assert.equal(world.agents[0].x, undefined);
});
