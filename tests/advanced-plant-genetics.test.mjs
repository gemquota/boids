import test from "node:test";
import assert from "node:assert/strict";
import { createPlantGenome, germinatePlant, growPlant, PLANT_GUILD_IDS } from "../organisms/plant_genetics.js";

test("advanced plant genomes retain all guild identities", () => {
  assert.equal(PLANT_GUILD_IDS.length, 13);
  for (const guild of PLANT_GUILD_IDS) {
    const genome = createPlantGenome(() => .5, null, guild);
    const plant = germinatePlant(10, 10, genome, () => .5);
    assert.equal(plant.guild, guild);
  }
});

test("valid plant node arrays are reused across growth ticks", () => {
  const plant = germinatePlant(10, 10, createPlantGenome(() => .5), () => .5);
  plant.energy = .2;
  growPlant(plant, { light:.5, moisture:.5, temperature:.55, nutrients:.5, season:0 }, .15, () => .5);
  const nodes = plant.nodes;
  for (let i = 0; i < 20; i++) {
    growPlant(plant, { light:.5, moisture:.5, temperature:.55, nutrients:.5, season:0 }, .15, () => .5);
  }
  assert.equal(plant.nodes, nodes);
});

test("malformed saved plant nodes are sanitized once before growth", () => {
  const plant = germinatePlant(10, 10, createPlantGenome(() => .5), () => .5);
  plant.nodes = [plant.nodes[0], null, { id: NaN }];
  plant.nextNodeId = 1;
  growPlant(plant, { light:.5, moisture:.5, temperature:.55, nutrients:.5, season:0 }, .15, () => .5);
  assert.equal(plant.nodes.length, 1);
  assert.ok(Number.isFinite(plant.nodes[0].id));
});

test("plant growth retains the reboot spore-release contract", () => {
  const plant = germinatePlant(10, 10, createPlantGenome(() => .5), () => .5);
  plant.energy = 1.2;
  plant.sporeCooldown = 0;
  plant.traits.sporeRate = 2;
  plant.nodes = Array.from({ length: 72 }, (_, id) => ({ id, parent: id ? id - 1 : null, x:0, y:0, length:2, angle:0, age:0, order:id }));
  plant.nextNodeId = 72;
  const result = growPlant(plant, { light:.5, moisture:.5, temperature:.55, nutrients:.5, season:0 }, .15, () => 0);
  assert.equal(result.spores, 1);
  assert.ok(plant.sporeCooldown > 0);
});
