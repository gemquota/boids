/**
 * Terrain-aware, renderer-independent centipede foot placement.
 * Feet are world-anchored through stance; swing trajectories adapt to terrain.
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
const wrap01 = value => ((value % 1) + 1) % 1;

function sampleSurface(sampleTerrain, x, y) {
  const sample = typeof sampleTerrain === "function" ? sampleTerrain(x, y) || {} : {};
  const sx = Number.isFinite(sample.slopeX) ? sample.slopeX : 0;
  const sy = Number.isFinite(sample.slopeY) ? sample.slopeY : 0;
  const length = Math.hypot(sx, sy, 1);
  return {
    height: Number.isFinite(sample.height) ? sample.height : 0,
    normal: { x: -sx / length, y: -sy / length, z: 1 / length },
    traction: clamp(sample.traction ?? 0.8, 0.05, 1),
    material: sample.material ?? "soil"
  };
}

export function advanceGroundedFoot({
  anchor, heading = 0, side = 1, phase = 0, previous = null,
  sampleTerrain = null, strideLength = 1, lateralOffset = 0.8,
  stanceRatio = 0.62, liftHeight = 0.3, footRadius = 0.05
} = {}) {
  if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) throw new TypeError("A finite foot anchor is required");
  const stance = clamp(stanceRatio, 0.35, 0.85);
  const p = wrap01(phase);
  const forward = { x: Math.cos(heading), y: Math.sin(heading) };
  const lateral = { x: -forward.y * Math.sign(side || 1), y: forward.x * Math.sign(side || 1) };
  const desired = {
    x: anchor.x + forward.x * strideLength * (0.5 - p) + lateral.x * lateralOffset,
    y: anchor.y + forward.y * strideLength * (0.5 - p) + lateral.y * lateralOffset
  };
  const prior = previous || { x: desired.x, y: desired.y, phase: p, planted: p < stance };
  let foot = { x: prior.x, y: prior.y };
  let planted = prior.planted === true;
  let swing = 0;
  let swingStart = prior.swingStart || null;
  let swingTarget = prior.swingTarget || null;

  if (!previous) {
    foot = desired;
    planted = p < stance;
  } else if (p < stance) {
    if (prior.phase >= stance || p < prior.phase) {
      foot = desired;
      planted = true;
      swingStart = null;
      swingTarget = null;
    }
  } else {
    if (prior.phase < stance) {
      swingStart = { x: prior.x, y: prior.y };
      swingTarget = desired;
      planted = false;
    }
    swingStart = swingStart || { x: prior.x, y: prior.y };
    swingTarget = swingTarget || desired;
    const t = clamp((p - stance) / (1 - stance), 0, 1);
    foot = { x: swingStart.x + (swingTarget.x - swingStart.x) * t, y: swingStart.y + (swingTarget.y - swingStart.y) * t };
    swing = Math.sin(Math.PI * t) * Math.max(0, liftHeight);
  }

  const surface = sampleSurface(sampleTerrain, foot.x, foot.y);
  return {
    x: foot.x, y: foot.y, z: surface.height + Math.max(0, footRadius) + swing,
    planted, swing, phase: p, swingStart, swingTarget, normal: surface.normal,
    traction: surface.traction, material: surface.material
  };
}

export function buildGroundedLegTargets({
  segments = [], tick = 0, gaitFrequency = 0.035, strideLength = 1,
  legLength = 1, lateralOffset = 0.8, liftHeight = 0.3,
  sampleTerrain = null, previousFeet = []
} = {}) {
  const feet = [];
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index];
    const heading = Number.isFinite(segment.angle) ? segment.angle : 0;
    const phaseBase = tick * gaitFrequency - index * 0.11;
    const radius = Math.max(0.05, Number(segment.radius ?? segment.r) || 1);
    for (const side of [-1, 1]) {
      const phase = wrap01(phaseBase + (side > 0 ? 0.5 : 0));
      const key = index * 2 + (side > 0 ? 1 : 0);
      const previous = previousFeet[key] || null;
      const foot = advanceGroundedFoot({
        anchor: { x: segment.x, y: segment.y }, heading, side, phase, previous,
        sampleTerrain, strideLength: strideLength * radius * 1.8,
        lateralOffset: lateralOffset * radius, liftHeight: liftHeight * radius,
        footRadius: radius * 0.06
      });
      feet[key] = { ...foot, segmentIndex: index, side, hip: { x: segment.x, y: segment.y, z: finiteOrZero(segment.z) + radius * 0.35 }, knee: { x: (segment.x + foot.x) * 0.5, y: (segment.y + foot.y) * 0.5, z: foot.z + legLength * radius * 0.35 } };
    }
  }
  return feet;
}
function finiteOrZero(value) { return Number.isFinite(value) ? value : 0; }
