import { createWorld, stepWorld } from "../core/simulation.js";
import { createHabitat, sampleHabitat } from "../organisms/ecology.js";
import { createPlantGenome, germinatePlant, growPlant } from "../organisms/plant_genetics.js";
import { advanceFieldEcology } from "../organisms/field-ecology.js";
import { createPlantGenome as createAdvancedGenome, germinatePlant as germinateAdvancedPlant, growPlant as growAdvancedPlant } from "../organisms/plant_genetics_advanced.js";

const COUNTS = [500, 1000, 2000];
const WIDTH = 1200;
const HEIGHT = 800;
const WARMUP_FRAMES = 20;
const MEASURE_FRAMES = 120;
const SEED = 0xB01D5;

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)];
const round = value => Number(value.toFixed(3));

function run(count) {
  const world = createWorld(WIDTH, HEIGHT, count, SEED);
  const settings = { reproduction: false, maxSpeed: 1.65 };
  for (let i = 0; i < WARMUP_FRAMES; i++) stepWorld(world, 1, settings);

  const samples = [];
  for (let i = 0; i < MEASURE_FRAMES; i++) {
    const start = performance.now();
    stepWorld(world, 1, settings);
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  return {
    agents: count,
    seed: SEED,
    viewport: [WIDTH, HEIGHT],
    warmupFrames: WARMUP_FRAMES,
    measuredFrames: MEASURE_FRAMES,
    medianMs: round(percentile(samples, 0.5)),
    p95Ms: round(percentile(samples, 0.95)),
    worstMs: round(samples[samples.length - 1])
  };
}


function runEcology(plantCount = 700, nodeCount = 20) {
  let state = SEED;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const env = createHabitat(WIDTH, HEIGHT, SEED);
  env.clock = 18000;
  const plants = Array.from({ length: plantCount }, (_, index) => {
    const genome = createPlantGenome(random);
    const plant = germinatePlant(random() * WIDTH, random() * HEIGHT, genome, random);
    plant.id = index + 1;
    plant.age = 500;
    plant.energy = 1;
    for (let n = 1; n < nodeCount; n++) {
      const angle = random() * Math.PI * 2;
      plant.nodes.push({
        id: n, parent: n - 1, x: Math.cos(angle) * n * 2,
        y: Math.sin(angle) * n * 2, length: 4, angle, age: 100, order: n
      });
    }
    plant.nextNodeId = nodeCount;
    return plant;
  });
  const samples = [];
  for (let frame = 0; frame < 140; frame++) {
    const start = performance.now();
    advanceFieldEcology(env, plants, [], 1);
    for (const plant of plants) {
      const local = sampleHabitat(env, plant.x, plant.y);
      growPlant(plant, { ...local, light: .5, season: 0, biome: "grassland" }, .15, random);
    }
    const elapsed = performance.now() - start;
    if (frame >= 20) samples.push(elapsed);
  }
  samples.sort((a, b) => a - b);
  return {
    plants: plantCount, nodesPerPlant: nodeCount, fields: env.fields.length,
    warmupFrames: 20, measuredFrames: 120,
    medianMs: round(percentile(samples, .5)),
    p95Ms: round(percentile(samples, .95)),
    worstMs: round(samples[samples.length - 1])
  };
}


function runAdvancedPlantGrowth(plantCount = 700, nodeCount = 20) {
  let state = SEED;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const env = createHabitat(WIDTH, HEIGHT, SEED);
  env.clock = 18000;
  const plants = Array.from({ length: plantCount }, (_, index) => {
    const genome = createAdvancedGenome(random);
    const plant = germinateAdvancedPlant(random() * WIDTH, random() * HEIGHT, genome, random);
    plant.id = index + 1;
    plant.age = 500;
    plant.energy = 1;
    for (let n = 1; n < nodeCount; n++) {
      const angle = random() * Math.PI * 2;
      plant.nodes.push({ id:n, parent:n-1, x:Math.cos(angle)*n*2, y:Math.sin(angle)*n*2, length:4, angle, age:100, order:n });
    }
    plant.nextNodeId = nodeCount;
    return plant;
  });
  const samples = [];
  for (let frame = 0; frame < 140; frame++) {
    const start = performance.now();
    advanceFieldEcology(env, plants, [], 1);
    for (const plant of plants) {
      const local = sampleHabitat(env, plant.x, plant.y);
      growAdvancedPlant(plant, { ...local, light:.5, season:0, biome:"grassland" }, .15, random);
    }
    const elapsed = performance.now() - start;
    if (frame >= 20) samples.push(elapsed);
  }
  samples.sort((a,b)=>a-b);
  return { plants:plantCount, nodesPerPlant:nodeCount, fields:env.fields.length, warmupFrames:20, measuredFrames:120,
    medianMs:round(percentile(samples,.5)), p95Ms:round(percentile(samples,.95)), worstMs:round(samples[samples.length-1]) };
}

const report = {
  benchmark: "boids3-core-and-ecology",
  note: "Node runtime baseline only; not a substitute for Moto g57 browser measurements.",
  core: COUNTS.map(run),
  ecology: runEcology(),\n  advancedPlantGrowth: runAdvancedPlantGrowth()
};
console.log(JSON.stringify(report, null, 2));
