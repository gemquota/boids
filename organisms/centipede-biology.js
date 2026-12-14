// Deterministic, allocation-light mechanics for centipede realism series 2.
// All functions are pure except the explicitly named state update helpers.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
const TAU = Math.PI * 2;

export function terrainFootPlacement(foot, sampleTerrain = () => ({ elevation: 0, slopeX: 0, slopeY: 0 })) {
  const ground = sampleTerrain(foot.x, foot.y) || {};
  return { x: foot.x, y: foot.y, z: Number(ground.elevation) || 0,
    normalX: -(Number(ground.slopeX) || 0), normalY: -(Number(ground.slopeY) || 0), planted: true };
}

export function substrateTraction(environment = {}) {
  const water = clamp(environment.waterDepth ?? 0, 0, 1);
  const moisture = clamp(environment.moisture ?? 0.35, 0, 1);
  const sediment = clamp(environment.sediment ?? 0.5, 0, 1);
  const rock = clamp(environment.rockiness ?? 0, 0, 1);
  return clamp(0.88 + rock * 0.2 - moisture * sediment * 0.52 - water * 0.9, 0.04, 1);
}

export function evaluateFootSlip(foot, traction, dt = 1) {
  const grip = clamp(traction, 0.04, 1);
  const dx = (foot.targetX ?? foot.x) - foot.x, dy = (foot.targetY ?? foot.y) - foot.y;
  const demand = Math.hypot(dx, dy) / Math.max(0.001, dt);
  const slip = clamp((demand - grip * 2.4) / 2.4, 0, 1);
  return { slip, x: foot.x + dx * (1 - slip), y: foot.y + dy * (1 - slip), traction: grip };
}

export function bodyUndulation(phase, flexibility = 1, turn = 0) {
  const amplitude = clamp(flexibility, 0.4, 1.8) * (0.12 + Math.abs(turn) * 0.22);
  return Math.sin(phase) * amplitude + clamp(turn, -1, 1) * 0.16;
}

export function createVibrationPulse(x, y, strength = 1, sourceId = null) {
  return { x, y, strength: clamp(strength, 0, 1), sourceId, age: 0, radius: 0 };
}
export function sampleSubstrateVibration(agent, pulses = [], { range = 180, dt = 1 } = {}) {
  let forward = 0, lateral = 0;
  const heading = Math.atan2(agent.vy || 0, agent.vx || 1);
  for (const pulse of pulses) {
    if (!pulse || pulse.sourceId === agent.id) continue;
    const dx = pulse.x - agent.x, dy = pulse.y - agent.y, d = Math.hypot(dx, dy);
    if (d > range || d < 0.001) continue;
    const signal = clamp(pulse.strength, 0, 1) * Math.exp(-d / (range * 0.42)) / (1 + pulse.age * 0.025);
    forward += signal * Math.cos(Math.atan2(dy, dx) - heading);
    lateral += signal * Math.sin(Math.atan2(dy, dx) - heading);
  }
  return [clamp(forward, -1, 1), clamp(lateral, -1, 1)];
}

export function depositPheromone(field, x, y, amount = 0.08, cellSize = 24) {
  const key = Math.floor(x / cellSize) + ':' + Math.floor(y / cellSize);
  field.set(key, clamp((field.get(key) || 0) + amount, 0, 1));
  return key;
}
export function diffusePheromone(field, decay = 0.985) {
  for (const [key, value] of field) {
    const next = value * clamp(decay, 0, 1);
    if (next < 0.002) field.delete(key); else field.set(key, next);
  }
  return field;
}
export function samplePheromoneGradient(field, x, y, cellSize = 24) {
  const cx = Math.floor(x / cellSize), cy = Math.floor(y / cellSize), at = (dx, dy) => field.get((cx + dx) + ':' + (cy + dy)) || 0;
  return { x: at(1, 0) - at(-1, 0), y: at(0, 1) - at(0, -1), strength: at(0, 0) };
}

export function sampleOcelli(agent, lightAt = () => 0.5) {
  const heading = Math.atan2(agent.vy || 0, agent.vx || 1);
  const left = clamp(lightAt(agent.x + Math.cos(heading - 0.65) * 8, agent.y + Math.sin(heading - 0.65) * 8), 0, 1);
  const right = clamp(lightAt(agent.x + Math.cos(heading + 0.65) * 8, agent.y + Math.sin(heading + 0.65) * 8), 0, 1);
  return { intensity: (left + right) * 0.5, direction: clamp(right - left, -1, 1) };
}

export function feedingMechanics(agent, prey, dt = 1) {
  if (!agent || agent.dead || !prey || prey.dead) return { gripping: false, progress: 0, energyGain: 0 };
  const distance = Math.hypot(prey.x - agent.x, prey.y - agent.y);
  const reach = Math.max(2, (agent.radius || 2) * 1.8);
  const gripping = distance <= reach;
  const progress = gripping ? clamp((agent.feedProgress || 0) + dt * 0.012, 0, 1) : 0;
  return { gripping, progress, energyGain: gripping && progress >= 1 ? 0.08 : 0 };
}

export function defensivePosture(agent, threat, distance = Infinity) {
  const danger = !!(threat && !threat.dead && distance < Math.max(12, (agent.radius || 2) * 5));
  return { threat: danger, curl: danger ? clamp(1 - distance / Math.max(12, (agent.radius || 2) * 5), 0, 1) : 0,
    deployForcipules: danger, braceLegs: danger };
}

export function updateSegmentInjury(segment, damage = 0, dt = 1) {
  const integrity = clamp(segment.integrity ?? 1, 0, 1);
  const next = clamp(integrity - Math.max(0, damage) + (segment.injury ? dt * 0.0008 : 0), 0, 1);
  const injury = 1 - next;
  return { ...segment, integrity: next, injury, appendageLost: next < 0.18,
    regrowth: clamp((segment.regrowth || 0) + (next < 0.98 ? dt * 0.00025 : 0), 0, 1) };
}
