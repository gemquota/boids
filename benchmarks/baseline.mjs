import { createWorld, stepWorld } from "../core/simulation.js";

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

const report = {
  benchmark: "boids3-core-step",
  note: "Node runtime baseline only; not a substitute for Moto g57 browser measurements.",
  results: COUNTS.map(run)
};
console.log(JSON.stringify(report, null, 2));
