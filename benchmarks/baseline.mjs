import { createWorld, stepWorld } from "../core/simulation.js";
import { createHabitat, sampleHabitat } from "../organisms/ecology.js";
import { createPlantGenome, germinatePlant, growPlant, PLANT_GUILD_IDS } from "../organisms/plant_genetics.js";
import { advancePlantCommunity } from "../organisms/plant-community.js";
import { createEnvironment } from "../organisms/environment.js";
import { advanceFieldEcology } from "../organisms/field-ecology.js";
import { updateCentipedeBodies as updateRebootCentipedes } from "../organisms/centipedes.js";
import { updateCentipedeBodies as updateAdvancedCentipedes } from "../organisms/centipedes_advanced.js";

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



function runPlantCommunity(plantCount = 700, agentCount = 1200, nodeCount = 20) {
  let state = SEED;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const env = createEnvironment(WIDTH, HEIGHT, SEED);
  const plants = Array.from({ length: plantCount }, (_, index) => {
    const guild = PLANT_GUILD_IDS[index % PLANT_GUILD_IDS.length];
    const genome = createPlantGenome(random, null, guild);
    const plant = germinatePlant(random() * WIDTH, random() * HEIGHT, genome, random);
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
  const agents = Array.from({ length: agentCount }, (_, id) => ({
    id:id+1, x:random()*WIDTH, y:random()*HEIGHT, vx:random()-.5, vy:random()-.5,
    dead:false, traits:{ frugivory:random()*.9, pollination:random()*.4 }
  }));
  const samples = [];
  for (let frame = 0; frame < 140; frame++) {
    const start = performance.now();
    advancePlantCommunity(env, plants, agents, 1, random);
    if (frame >= 20) samples.push(performance.now() - start);
  }
  samples.sort((a,b)=>a-b);
  return {
    plants:plantCount, agents:agentCount, nodesPerPlant:nodeCount,
    warmupFrames:20, measuredFrames:120,
    medianMs:round(percentile(samples,.5)),
    p95Ms:round(percentile(samples,.95)),
    worstMs:round(samples[samples.length-1])
  };
}

function runCentipedeBodies(update, population = 24, segments = 64) {
  const width = 2400, height = 1800, spacing = 3;
  const agents = Array.from({ length: population }, (_, id) => {
    const x = 140 + (id % 8) * 280;
    const y = 140 + Math.floor(id / 8) * 420;
    const angle = (id % 3) * .07;
    return {
      id, x, y, vx: .8, vy: .15, radius: 2.5, mass: 1.2,
      massScale: 1, segments, traits: { bodyFlexibility:1, defense:1, attack:1 },
      phenotype: { radius:2.5, segmentSpacingScale:1, segmentUniformity:.85, regionalGrowth:1 },
      segmentTrail: Array.from({ length: segments * 3 }, (_, index) => ({
        x: x - Math.cos(angle) * index * spacing,
        y: y - Math.sin(angle) * index * spacing
      }))
    };
  });
  for (let i=0;i<10;i++) update(agents,{width,height,tick:i,dt:1});
  const samples=[];
  for(let i=0;i<60;i++){
    const start=performance.now();
    update(agents,{width,height,tick:i+10,dt:1});
    samples.push(performance.now()-start);
  }
  samples.sort((a,b)=>a-b);
  return {population,segments,totalSegments:population*segments,medianMs:round(percentile(samples,.5)),p95Ms:round(percentile(samples,.95)),worstMs:round(samples[samples.length-1])};
}

const report = {
  benchmark: "boids3-core-and-ecology",
  note: "Node runtime baseline only; not a substitute for Moto g57 browser measurements.",
  core: COUNTS.map(run),
  plantEcology: runEcology(),
  plantCommunity: runPlantCommunity(),
  centipedeBodies: {
    reboot: runCentipedeBodies(updateRebootCentipedes),
    advanced: runCentipedeBodies(updateAdvancedCentipedes)
  }
};
console.log(JSON.stringify(report, null, 2));
