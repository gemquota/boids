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
  agents.forEach((agent, index) => { const p = pointFor(topologyId, index, agents.length, width, height), radius = agent.radius || 3; agent.x = clamp(p.x, radius + 2, width - radius - 2); agent.y = clamp(p.y, radius + 2, height - radius - 2); agent.vx = 0; agent.vy = 0; agent.ax = 0; agent.ay = 0; agent.activity = null; agent.activityTarget = null; agent.activityNodeTarget = null; agent.waterTarget = null; agent.segmentTrail = []; });
  const plants = habitat?.plants || [];
  plants.forEach((plant, index) => { const p = pointFor(topologyId, index, plants.length, width, height), offset = topologyId === "1B" ? 34 : 22; plant.x = clamp(p.x + Math.cos(index * 2.399) * offset, 3, width - 3); plant.y = clamp(p.y + Math.sin(index * 2.399) * offset, 3, height - 3); });
  const scenario = { id: topology.id, name: topology.name, tick: Math.floor(world?.tick || 0), agents: agents.length, plants: plants.length };
  if (world) world.scenario = scenario;
  return { ok: true, scenario };
}
export function scenarioTopology(id) { return SCENARIO_TOPOLOGIES.find(item => item.id === id) || null; }
