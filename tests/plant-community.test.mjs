import test from "node:test";
import assert from "node:assert/strict";
import { advancePlantCommunity } from "../organisms/plant-community.js";
import { createPlantGenome, germinatePlant } from "../organisms/plant_genetics.js";
import { createEnvironment, environmentSummary } from "../organisms/environment.js";

function environment() {
  return {
    width: 400, height: 300, cols: 8, rows: 6,
    fields: Array.from({ length: 48 }, () => ({ water: false, moisture: .65, nutrients: .8, light: .8, canopyShade: 0, detritusBoost: 0 })),
    seedBank: []
  };
}
function plant(x, y, guild = "lantern-canopy", random = () => .5) {
  const genome = createPlantGenome(random, null, guild);
  const p = germinatePlant(x, y, genome, random);
  p.energy = 1;
  p.nodes.push({ id: 1, parent: 0, x: 2, y: 0, length: 2, angle: 0, order: 1, food: 1, fruit: null });
  p.nextNodeId = 2;
  return p;
}

test("plant community computes bounded canopy shade and local competition", () => {
  const env = environment(), canopy = plant(150, 150), neighbour = plant(164, 150);
  const result = advancePlantCommunity(env, [canopy, neighbour], [], 1, () => .5);
  assert.ok(canopy.localShade >= 0 && canopy.localShade <= .88);
  assert.ok(canopy.competition > 0);
  assert.ok(result.shade >= 0 && result.competition > 0);
  assert.ok(env.fields.some(f => f.canopyShade > 0));
});

test("plant roots withdraw nutrients from the local soil field", () => {
  const env = environment(), p = plant(180, 150), field = env.fields[3 * env.cols + 3], before = field.nutrients;
  const result = advancePlantCommunity(env, [p], [], 100, () => .5);
  assert.ok(field.nutrients < before);
  assert.ok(p.rootNutrientReserve > 0);
  assert.ok(result.nutrientUptake > 0);
});

test("visiting frugivores pollinate fruiting plants", () => {
  const env = environment(), p = plant(150, 150, "nectarbulb");
  p.traits.fruitRichness = 1.8;
  const visitor = { id: 1, x: 151, y: 150, vx: 1, vy: 0, dead: false, traits: { frugivory: 1.4 } };
  const result = advancePlantCommunity(env, [p], [visitor], 500, () => .1);
  assert.ok(result.pollination > 0);
  assert.ok(p.nodes.some(n => n.fruit?.pollinated));
});

test("ingested seeds are dispersed and later germinate on viable soil", () => {
  const env = environment(), p = plant(120, 120), genome = p.genome;
  const agent = { id: 4, x: 200, y: 150, vx: 1, vy: 0, dead: false, carriedSeeds: [{ genome, timer: 1 }] };
  const dispersed = advancePlantCommunity(env, [p], [agent], 2, () => .5);
  assert.equal(dispersed.seedsDispersed, 1);
  assert.equal(env.seedBank.length, 1);
  const seed = env.seedBank[0];
  const index = Math.floor(seed.y / env.height * env.rows) * env.cols + Math.floor(seed.x / env.width * env.cols);
  env.fields[index].moisture = .8;
  const germinated = advancePlantCommunity(env, [p], [], 1000, () => 0);
  assert.equal(germinated.seedlings.length, 1);
  assert.equal(germinated.seedlings[0].kind, "plant");
});

test("plant community remains safe with empty populations and invalid time steps", () => {
  const env = environment();
  assert.deepEqual(advancePlantCommunity(env, [], [], 0), {
    shade: 0, competition: 0, nutrientUptake: 0, pollination: 0, seedsDispersed: 0, seedlings: []
  });
});

test("parasitic plants draw a bounded amount of energy from nearby hosts", () => {
  const env = environment(), parasite = plant(150, 150), host = plant(160, 150);
  parasite.traits.parasitism = 1.8;
  const beforeHost = host.energy, beforeParasite = parasite.energy;
  advancePlantCommunity(env, [parasite, host], [], 1000, () => .5);
  assert.ok(host.energy < beforeHost);
  assert.ok(parasite.energy > beforeParasite);
});

test("dead plant biomass returns detritus, humus and nutrients to soil once", () => {
  const env = environment(), p = plant(180, 150);
  p.energy = 0;
  const field = env.fields[3 * env.cols + 3];
  advancePlantCommunity(env, [p], [], 1, () => .5);
  const detritus = field.detritus;
  assert.ok(detritus > 0);
  assert.ok(field.humus > 0);
  assert.ok(field.nutrients > .8);
  advancePlantCommunity(env, [p], [], 1, () => .5);
  assert.equal(field.detritus, detritus);
});

test("aquatic guild seeds germinate in water while terrestrial seeds require land", () => {
  const env = environment(), aquaticGenome = createPlantGenome(() => .5, null, "tide-reed");
  const carrier = { id: 9, x: 200, y: 150, vx: 1, vy: 0, dead: false, carriedSeeds: [{ genome: aquaticGenome, timer: 1 }] };
  advancePlantCommunity(env, [], [carrier], 2, () => .5);
  const seed = env.seedBank[0], index = Math.floor(seed.y / env.height * env.rows) * env.cols + Math.floor(seed.x / env.width * env.cols);
  env.fields[index].water = true;
  env.fields[index].moisture = .8;
  const result = advancePlantCommunity(env, [], [], 1000, () => 0);
  assert.equal(result.seedlings.length, 1);
  assert.equal(result.seedlings[0].guild, "tide-reed");
});

test("salt mangroves require saline water for seed-bank germination", () => {
  const env = environment(), genome = createPlantGenome(() => .5, null, "salt-mangrove");
  const carrier = { id: 10, x: 200, y: 150, vx: 1, vy: 0, dead: false, carriedSeeds: [{ genome, timer: 1 }] };
  advancePlantCommunity(env, [], [carrier], 2, () => .5);
  const seed = env.seedBank[0], index = Math.floor(seed.y / env.height * env.rows) * env.cols + Math.floor(seed.x / env.width * env.cols);
  env.fields[index].water = true;
  env.fields[index].salinity = .9;
  env.fields[index].moisture = .8;
  const result = advancePlantCommunity(env, [], [], 1000, () => 0);
  assert.equal(result.seedlings.length, 1);
  assert.equal(result.seedlings[0].guild, "salt-mangrove");
});

test("procedural watershed distinguishes freshwater, saline coast and land", () => {
  const env = createEnvironment(1200, 800, 73);
  assert.ok(env.fields.some(f => f.water && f.salinity < .35 && f.waterType === "freshwater"));
  assert.ok(env.fields.some(f => f.water && f.salinity >= .35 && f.waterType === "saltwater"));
  assert.ok(env.fields.some(f => !f.water && f.waterType === "land"));
  const summary = environmentSummary(env);
  assert.ok(summary.freshwaterCoverage > 0);
  assert.ok(summary.saltwaterCoverage > 0);
});
