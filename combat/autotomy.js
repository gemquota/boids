/**
 * Deterministic centipede tail autotomy and regrowth.
 *
 * This module is deliberately host-neutral. It operates on Boids' numeric
 * segment count and articulated body point snapshots, but does not spawn
 * carcasses or alter combat state. The caller owns detached-chunk ecology.
 */
const MIN_MASS = 0.7;
const MASS_PER_SEGMENT = 1 / 8.5;
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

function segmentCountForMass(mass) {
  return Math.max(1, Math.min(128, 1 + Math.floor((Math.max(MIN_MASS, mass) - MIN_MASS) * 8.5 + 1e-8)));
}

export function severCentipedeTail(agent, requestedSegments = 1, tick = 0, cause = "combat") {
  if (!agent || agent.dead) return { status: "invalid", detached: null, remaining: 0 };
  const current = Math.max(1, Math.min(128, Math.floor(Number(agent.segments) || 1)));
  const count = Math.max(0, Math.min(current - 1, Math.floor(Number(requestedSegments) || 0)));
  if (!count) return { status: "protected-head", detached: null, remaining: current };

  const remaining = current - count;
  const points = Array.isArray(agent.bodySegments) ? agent.bodySegments : [];
  const detachedPoints = points.slice(remaining).map((point, index) => ({
    x: Number.isFinite(point?.x) ? point.x : Number(agent.x) || 0,
    y: Number.isFinite(point?.y) ? point.y : Number(agent.y) || 0,
    angle: Number.isFinite(point?.angle) ? point.angle : 0,
    sourceIndex: remaining + index
  }));
  const previousMass = Math.max(MIN_MASS, Number(agent.mass) || MIN_MASS);
  const maximumMassForRemaining = MIN_MASS + (remaining - 1) * MASS_PER_SEGMENT;
  const newMass = Math.min(previousMass, maximumMassForRemaining);
  agent.mass = Math.max(MIN_MASS, newMass);
  agent.segments = Math.min(remaining, segmentCountForMass(agent.mass));
  agent.regrowth = {
    targetMass: previousMass,
    lostSegments: current - agent.segments,
    startedAtTick: Math.max(0, Math.floor(Number(tick) || 0)),
    cause: String(cause),
    progress: 0
  };
  agent.bodySegments = points.slice(0, agent.segments);
  agent.footAnchors = null;

  const detached = {
    id: `autotomy:${String(agent.id ?? "unknown")}:${agent.regrowth.startedAtTick}:${agent.regrowth.lostSegments}`,
    parentId: agent.id ?? null,
    cause: agent.regrowth.cause,
    tick: agent.regrowth.startedAtTick,
    segments: detachedPoints.length || count,
    points: detachedPoints,
    mass: Math.max(0, previousMass - agent.mass)
  };
  return { status: "severed", detached, remaining: agent.segments, lost: count };
}

/** Regrowth is energy/condition limited and bounded; normal mass growth remains
 * the responsibility of growCentipedeMass in the host simulation. */
export function advanceCentipedeRegrowth(agent, dt = 1, traits = agent?.traits || {}) {
  const state = agent?.regrowth;
  if (!agent || agent.dead || !state || state.targetMass <= agent.mass) {
    if (agent && state && state.targetMass <= agent.mass + 1e-8) agent.regrowth = null;
    return { active: false, restoredSegments: 0, progress: 1 };
  }
  const energy = clamp(Number(agent.energy ?? 0.7), 0, 1);
  const health = clamp(Number(agent.health ?? 1), 0, 1);
  const growthTrait = clamp(Number(traits.segmentGrowth ?? 1), 0.65, 1.45);
  const rate = 0.00072 * energy * health * growthTrait * Math.max(0, Number(dt) || 0);
  const before = segmentCountForMass(agent.mass);
  agent.mass = Math.min(state.targetMass, agent.mass + rate);
  const after = segmentCountForMass(agent.mass);
  agent.segments = Math.max(agent.segments || 1, after);
  state.progress = clamp((agent.mass - (state.targetMass - state.lostSegments * MASS_PER_SEGMENT)) /
    Math.max(1e-8, state.lostSegments * MASS_PER_SEGMENT), 0, 1);
  if (agent.mass >= state.targetMass - 1e-8) {
    agent.mass = state.targetMass;
    agent.regrowth = null;
  }
  return { active: !!agent.regrowth, restoredSegments: Math.max(0, after - before), progress: state.progress };
}
