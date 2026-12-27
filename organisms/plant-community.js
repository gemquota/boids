// Spatially bounded plant-community dynamics for Boids 3.
// Handles canopy competition, soil uptake, pollination and animal-mediated seed dispersal.
import { germinatePlant } from "./plant_genetics.js";

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : 0));
const keyAt = (x, y, cell) => Math.floor(x / cell) + ":" + Math.floor(y / cell);
function buildGrid(items, cell) {
  const grid = new Map();
  for (const item of items) {
    if (!Number.isFinite(item?.x) || !Number.isFinite(item?.y)) continue;
    const key = keyAt(item.x, item.y, cell);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(item);
  }
  return grid;
}
function nearby(grid, x, y, radius, cell) {
  const found = [], minX = Math.floor((x - radius) / cell), maxX = Math.floor((x + radius) / cell);
  const minY = Math.floor((y - radius) / cell), maxY = Math.floor((y + radius) / cell);
  for (let gy = minY; gy <= maxY; gy++) for (let gx = minX; gx <= maxX; gx++) {
    for (const item of grid.get(gx + ":" + gy) || []) found.push(item);
  }
  return found;
}
function fieldAt(env, x, y) {
  const gx = clamp(Math.floor(x / Math.max(1, env.width) * env.cols), 0, env.cols - 1);
  const gy = clamp(Math.floor(y / Math.max(1, env.height) * env.rows), 0, env.rows - 1);
  return env.fields[gy * env.cols + gx] || null;
}
function plantSiteMatches(guild, field) {
  if (guild === "tide-reed") return !!field?.water && (field.salinity ?? .05) < .35;
  if (guild === "salt-mangrove") return !!field?.water && (field.salinity ?? .9) >= .35;
  return !!field && !field.water;
}
function terminalNodes(plant) {
  const parents = new Set((plant.nodes || []).filter(n => n.parent != null).map(n => n.parent));
  return (plant.nodes || []).filter(n => n.parent != null && !parents.has(n.id));
}

export function advancePlantCommunity(env, plants = [], agents = [], dt = 1, random = Math.random, parameters = {}) {
  if (!env?.fields?.length || !(dt > 0)) return { shade: 0, competition: 0, nutrientUptake: 0, pollination: 0, seedsDispersed: 0, seedlings: [] };
  const cell = Math.max(32, Math.min(env.width / env.cols, env.height / env.rows) * 1.6);
  const plantGrid = buildGrid(plants, cell), agentGrid = buildGrid(agents.filter(a => !a.dead), cell);
  let shadeTotal = 0, competitionTotal = 0, nutrientUptake = 0, pollination = 0, seedsDispersed = 0;
  const seedlings = [], seedBank = env.seedBank || (env.seedBank = []);
  const maxSeedBank = Math.max(100, Math.min(5000, parameters.plantSeedBankCapacity ?? 1600));
  const competitionStrength = clamp(parameters.plantCompetitionStrength ?? 1, 0, 3);
  const parasitismRate = clamp(parameters.plantParasitismRate ?? 1, 0, 3);
  const symbiosisStrength = clamp(parameters.plantSymbiosisStrength ?? 1, 0, 3);
  const pollinationRate = clamp(parameters.plantPollinationRate ?? 1, 0, 3);
  const seedDormancy = Math.max(0, parameters.plantSeedDormancy ?? 30);
  const detritusYield = clamp(parameters.plantDetritusYield ?? 1, 0, 3);

  for (const plant of plants) {
    if (!plant) continue;
    const traits = plant.traits || {};
    const expired = plant.energy <= .015 || plant.age > (traits.longevity || 1) * 26000;
    if (expired) {
      if (!plant.decomposed) {
        const f = fieldAt(env, plant.x, plant.y);
        const biomass = Math.max(.02, (plant.nodes?.length || 1) * .012 + Math.max(0, plant.energy || 0) * .08);
        if (f && !f.water) {
          f.detritus = (f.detritus || 0) + biomass * .72 * detritusYield;
          f.humus = (f.humus || 0) + biomass * .22 * detritusYield;
          f.nutrients = clamp((f.nutrients || 0) + biomass * .06 * detritusYield, 0, 1);
        }
        plant.decomposed = true;
      }
      continue;
    }
    const canopy = Math.max(.25, traits.canopyHeight || .5);
    const radius = 12 + canopy * 17 + Math.sqrt((plant.nodes || []).length) * 2;
    const neighbours = nearby(plantGrid, plant.x, plant.y, radius + 42, cell);
    let shade = 0, competition = 0, pollinatorVisits = 0;
    for (const other of neighbours) {
      if (other === plant || other.energy <= .015) continue;
      const dx = other.x - plant.x, dy = other.y - plant.y, d = Math.hypot(dx, dy);
      const otherCanopy = Math.max(.25, other.traits?.canopyHeight || .5);
      const reach = radius + 12 + otherCanopy * 15;
      if (d >= reach) continue;
      const overlap = 1 - d / reach;
      if (otherCanopy > canopy * .72) shade += overlap * Math.min(.28, otherCanopy * .085);
      competition += overlap * (.12 + Math.min(1.8, other.nodes?.length || 1) * .025) * competitionStrength;
      const parasitism = traits.parasitism || 0;
      if (parasitism > .45 && other.energy > .08) {
        const transfer = Math.min(other.energy - .04, dt * .00002 * parasitism * overlap * parasitismRate);
        if (transfer > 0) { other.energy -= transfer; plant.energy = Math.min(1.55, plant.energy + transfer * .82); }
      }
      const symbiosis = Math.min(traits.symbiosis || 0, other.traits?.symbiosis || 0) * symbiosisStrength;
      if (symbiosis > .35) {
        const delta = (other.rootNutrientReserve || 0) - (plant.rootNutrientReserve || 0);
        const exchange = Math.min(Math.abs(delta) * .012 * symbiosis, .000003 * dt * symbiosis);
        if (delta > 0) { other.rootNutrientReserve = Math.max(0, (other.rootNutrientReserve || 0) - exchange); plant.rootNutrientReserve = (plant.rootNutrientReserve || 0) + exchange; }
        else if (delta < 0) { plant.rootNutrientReserve = Math.max(0, (plant.rootNutrientReserve || 0) - exchange); other.rootNutrientReserve = (other.rootNutrientReserve || 0) + exchange; }
      }
    }
    const f = fieldAt(env, plant.x, plant.y);
    if (f) {
      plant.localShade = clamp(shade, 0, .88);
      plant.competition = clamp(competition, 0, 1.4);
      plant.localNutrients = f.nutrients ?? plant.localNutrients ?? .4;
      plant.localMoisture = f.moisture ?? plant.localMoisture ?? .4;
      const roots = Math.max(1, Math.sqrt((plant.nodes || []).length));
      const demand = dt * .000018 * (traits.rooting || .7) * roots * (1 + plant.competition);
      const taken = Math.min(Math.max(0, f.nutrients || 0), demand);
      f.nutrients = Math.max(0, (f.nutrients || 0) - taken);
      plant.rootNutrientReserve = Math.min(.04, (plant.rootNutrientReserve || 0) + taken);
      nutrientUptake += taken;
      if (!f.water) {
        f.canopyShade = clamp((f.canopyShade || 0) + plant.localShade * .12 + Math.min(.3, canopy * .035), 0, .92);
        f.detritusBoost = clamp((f.detritusBoost || 0) + (traits.saprotrophy || 0) * .025, 0, 1.5);
      }
    }
    const attraction = clamp((traits.pollinatorAttraction || .4) + (traits.nectarProduction || .35) * .35, .1, 2);
    const visitors = nearby(agentGrid, plant.x, plant.y, 34 + canopy * 8 + attraction * 8, cell);
    for (const visitor of visitors) {
      const d = Math.hypot(visitor.x - plant.x, visitor.y - plant.y);
      if (d > 34 + canopy * 8 + attraction * 8) continue;
      const frugivory = visitor.traits?.frugivory || 0;
      const pollinationTrait = visitor.traits?.pollination || visitor.traits?.nectarFeeding || 0;
      if (frugivory + pollinationTrait > .45) pollinatorVisits += clamp((frugivory + pollinationTrait) * attraction * (1 - d / (45 + canopy * 8 + attraction * 8)), 0, 1);
    }
    if (pollinatorVisits > 0 && (traits.fruitRichness || 0) > .35) {
      const credit = Math.min(1.5, pollinatorVisits * dt * .012 * pollinationRate);
      plant.pollinationCredit = Math.min(2, (plant.pollinationCredit || 0) + credit);
      const terminals = terminalNodes(plant);
      if (plant.pollinationCredit >= .25 && terminals.length) {
        const node = terminals[Math.floor(random() * terminals.length)];
        if (!node.fruit && random() < Math.min(.85, .18 + (traits.fruitRichness || 0) * .24)) {
          node.fruit = { food: .2 + (traits.fruitRichness || .45) * .16, energy: 3.8, glow: traits.bioluminescence || .5, pollinated: true };
          plant.pollinationCredit = Math.max(0, plant.pollinationCredit - .25);
          pollination++;
        }
      }
    }
    const stress = Math.max(0, competition - .25) * .00008 + Math.max(0, .12 - (f?.moisture ?? .4)) * .00012;
    plant.health = clamp((plant.health ?? 1) - stress * dt + Math.min(.00002, (plant.rootNutrientReserve || 0) * .0005), .05, 1);
    plant.energy = Math.max(0, plant.energy - stress * dt);
    shadeTotal += plant.localShade || 0;
    competitionTotal += plant.competition || 0;
  }

  // Seeds carried after fruit consumption are deposited away from the parent.
  for (const agent of agents) {
    if (agent.dead || !Array.isArray(agent.carriedSeeds) || !agent.carriedSeeds.length) continue;
    const keep = [];
    for (const seed of agent.carriedSeeds) {
      seed.timer = (seed.timer ?? 1) - dt;
      if (seed.timer > 0) { keep.push(seed); continue; }
      if (seedBank.length < maxSeedBank && seed.genome) {
        const angle = Math.atan2(agent.vy || 0, agent.vx || 1) + (random() - .5) * 1.8;
        const distance = 12 + random() * 28;
        seedBank.push({ x: clamp(agent.x + Math.cos(angle) * distance, 2, env.width - 2), y: clamp(agent.y + Math.sin(angle) * distance, 2, env.height - 2), genome: seed.genome, age: 0, ready: seedDormancy, sourcePlantId: seed.sourcePlantId });
        seedsDispersed++;
      }
    }
    agent.carriedSeeds = keep;
  }

  // Dormant seeds persist through unsuitable conditions and germinate only on viable soil.
  const pending = [];
  for (const seed of seedBank) {
    seed.age = (seed.age || 0) + dt;
    const f = fieldAt(env, seed.x, seed.y);
    if (seed.age >= (seed.ready ?? seedDormancy) && seed.age < 12000 && plants.length + seedlings.length < 700 && plantSiteMatches(seed.genome?.guild, f) && (f.moisture || 0) > .3 && (f.light ?? .5) > .12 && random() < .000018 * dt) {
      seedlings.push(germinatePlant(seed.x, seed.y, seed.genome, random));
    } else if (seed.age < 30000) pending.push(seed);
  }
  env.seedBank = pending;
  return {
    shade: plants.length ? shadeTotal / plants.length : 0,
    competition: plants.length ? competitionTotal / plants.length : 0,
    nutrientUptake, pollination, seedsDispersed, seedlings
  };
}
