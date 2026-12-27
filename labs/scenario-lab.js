// Scenario Lab: reproducible spatial arrangements for cross-system experiments.
// Changes positions and transient movement intent only. Genomes and global settings remain intact.
export const SCENARIO_TOPOLOGIES = Object.freeze([
  Object.freeze({ id: "1A", name: "Parallel lanes", description: "Independent parallel populations with limited cross-lane contact." }),
  Object.freeze({ id: "1B", name: "Shared trunk", description: "Several branches converge on a common resource and interaction corridor." }),
  Object.freeze({ id: "2C", name: "Hierarchical", description: "Nested tiers around a central hub." }),
  Object.freeze({ id: "4C", name: "Serial chain", description: "A continuous sequence exposing propagation, bottlenecks and queue effects." }),
  Object.freeze({ id: "7C", name: "Modular clusters", description: "Semi-independent modules with controlled cross-module contact." })
]);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function pointFor(id, index, count, width, height) {
  const n = Math.max(1, count);
  if (id === "1A") { const lanes = Math.min(5, Math.max(2, Math.ceil(Math.sqrt(n / 3)))), lane = index % lanes, slot = Math.floor(index / lanes), slots = Math.ceil(n / lanes); return { x: width * (.08 + .84 * (slot + .5) / slots), y: height * (.12 + .76 * (lane + .5) / lanes) }; }
  if (id === "1B") { const branch = index % 4, slot = Math.floor(index / 4), angle = branch * Math.PI / 2 + (slot % 2) * .12, radius = Math.max(18, Math.min(width, height) * (.12 + .62 * (Math.floor(slot / 2) + .5) / Math.max(1, Math.ceil(n / 8)))); return { x: width / 2 + Math.cos(angle) * radius, y: height / 2 + Math.sin(angle) * radius }; }
  if (id === "2C") { const ring = Math.floor(Math.sqrt(index)), first = ring * ring, within = index - first, ringCount = Math.max(1, 2 * ring + 1), angle = within / ringCount * Math.PI * 2, radius = ring === 0 ? 0 : Math.min(width, height) * (.08 + ring * .105); return { x: width / 2 + Math.cos(angle) * radius, y: height / 2 + Math.sin(angle) * radius }; }
  if (id === "4C") { const cols = Math.max(1, Math.ceil(Math.sqrt(n * width / Math.max(1, height)))), rows = Math.ceil(n / cols), row = Math.floor(index / cols), col = index % cols, snakeCol = row % 2 ? cols - 1 - col : col; return { x: width * (.08 + .84 * (snakeCol + .5) / cols), y: height * (.08 + .84 * (row + .5) / rows) }; }
  const modules = Math.min(8, Math.max(2, Math.ceil(Math.sqrt(n / 4)))), module = index % modules, local = Math.floor(index / modules), angle = local * 2.399963229728653, radius = Math.min(width, height) * (.025 + .035 * Math.sqrt(local)), cx = width * (.18 + .64 * ((module + .5) / modules)), cy = height * (.32 + .36 * (module % 2 ? 1 : 0));
  return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
}
export function applyScenarioTopology(world, habitat, topologyId, options = {}) {
  const topology = SCENARIO_TOPOLOGIES.find(item => item.id === topologyId);
  if (!topology) return { ok: false, reason: "unknown-topology", topologyId };
  const width = Math.max(1, Number(options.width || habitat?.width || world?.width || 1)), height = Math.max(1, Number(options.height || habitat?.height || world?.height || 1));
  const agents = (world?.agents || []).filter(agent => !agent.dead);
  agents.forEach((agent, index) => {
    const p = pointFor(topologyId, index, agents.length, width, height), radius = agent.radius || 3;
    const oldX = agent.x || 0, oldY = agent.y || 0;
    agent.x = clamp(p.x, radius + 2, width - radius - 2); agent.y = clamp(p.y, radius + 2, height - radius - 2);
    const dx = agent.x - oldX, dy = agent.y - oldY;
    if (Array.isArray(agent.segmentTrail) && agent.segmentTrail.length) {
      for (const point of agent.segmentTrail) { point.x += dx; point.y += dy; }
    } else {
      const count = Math.max(1, Math.min(768, Number(agent.segments) || 1)), angle = Math.atan2(agent.vy || 0, agent.vx || 1), spacing = radius * .56;
      agent.segmentTrail = Array.from({ length: count }, (_, i) => ({ x: agent.x - Math.cos(angle) * spacing * i, y: agent.y - Math.sin(angle) * spacing * i }));
    }
    agent.vx = 0; agent.vy = 0; agent.ax = 0; agent.ay = 0;
    agent.activity = null; agent.activityTarget = null; agent.activityNodeTarget = null; agent.waterTarget = null; agent.lockedTargetId = null;
    for (const key of ["combatMount", "combatRiding", "combatJawLatch", "combatRoll", "grappledBy", "grappling", "attachedPrey", "attackAnim", "attackState", "specialAttackState", "pounceState"]) delete agent[key];
    delete agent.arenaTargetId; delete agent.arenaDuoId;
    agent.airborne = false; agent.z = 0; agent.groundedFeet = []; agent.footAnchors = [];
  });
  const plants = habitat?.plants || [];
  const fieldAt = (x, y) => {
    if (!habitat?.fields?.length || !habitat.cols || !habitat.rows) return null;
    const gx = clamp(Math.floor(x / width * habitat.cols), 0, habitat.cols - 1), gy = clamp(Math.floor(y / height * habitat.rows), 0, habitat.rows - 1);
    return habitat.fields[gy * habitat.cols + gx] || null;
  };
  const siteMatches = (guild, field) => {
    if (!field) return true;
    if (guild === "tide-reed") return !!field.water && (field.salinity ?? .05) < .35;
    if (guild === "salt-mangrove") return !!field.water && (field.salinity ?? .9) >= .35;
    return !field.water;
  };
  plants.forEach((plant, index) => {
    const p = pointFor(topologyId, index, plants.length, width, height), offset = topologyId === "1B" ? 34 : 22;
    const target = { x: clamp(p.x + Math.cos(index * 2.399) * offset, 3, width - 3), y: clamp(p.y + Math.sin(index * 2.399) * offset, 3, height - 3) };
    if (siteMatches(plant.guild, fieldAt(target.x, target.y))) { plant.x = target.x; plant.y = target.y; return; }
    // Preserve each guild's land/freshwater/saltwater niche. Find the nearest
    // matching field cell; if none exists, leave the plant where it was.
    let best = null, bestDistance = Infinity;
    if (habitat?.fields?.length && habitat.cols && habitat.rows) {
      for (let cell = 0; cell < habitat.fields.length; cell++) {
        const field = habitat.fields[cell]; if (!siteMatches(plant.guild, field)) continue;
        const x = ((cell % habitat.cols) + .5) * width / habitat.cols, y = (Math.floor(cell / habitat.cols) + .5) * height / habitat.rows;
        const distance = (x - target.x) ** 2 + (y - target.y) ** 2;
        if (distance < bestDistance) { bestDistance = distance; best = { x, y }; }
      }
    }
    if (best) { plant.x = best.x; plant.y = best.y; }
  });
  if (world) { world.arena = null; world.arenaTournament = null; world.playerCombatStates = {}; }
  const scenario = { id: topology.id, name: topology.name, tick: Math.floor(world?.tick || 0), agents: agents.length, plants: plants.length };
  if (world) world.scenario = scenario;
  return { ok: true, scenario };
}
export function scenarioTopology(id) { return SCENARIO_TOPOLOGIES.find(item => item.id === id) || null; }
