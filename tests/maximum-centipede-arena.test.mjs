import test from "node:test";
import assert from "node:assert/strict";
import { createMaximumCentipedeArenaScenario, validateScenario } from "../core/scenarios.js";

test("maximum-centipede arena runs two sprite-backed 768-segment Ancients in an expanded world", () => {
  const scenario = createMaximumCentipedeArenaScenario();
  assert.equal(validateScenario(scenario).valid, true);
  assert.equal(scenario.population.centipedes.length, 2);
  assert.deepEqual([scenario.world.width, scenario.world.height], [72000, 54000]);
  assert.ok(scenario.tags.includes("two-ancients"));
  for (const ancient of scenario.population.centipedes) {
    assert.equal(ancient.segments, 768);
    assert.equal(ancient.traits.maximumLength, 3);
    assert.ok(ancient.segmentAges.length === 768);
  }
});
