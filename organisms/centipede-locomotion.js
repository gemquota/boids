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
    material: sample.material ?? "soil",
    water: sample.water === true || sample.material === "water"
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
    // Recompute the touchdown point during recovery. The body segment can turn
    // substantially during a swing; freezing the old target makes the foot
    // reach behind the moving hip and creates visible skating.
    swingTarget = desired;
    const t = clamp((p - stance) / (1 - stance), 0, 1);
    foot = { x: swingStart.x + (swingTarget.x - swingStart.x) * t, y: swingStart.y + (swingTarget.y - swingStart.y) * t };
    swing = Math.sin(Math.PI * t) * Math.max(0, liftHeight);
  }

  let surface = sampleSurface(sampleTerrain, foot.x, foot.y);
  // Water is not a stable stance surface: let the foot follow the gait target
  // and prevent a stale land anchor from dragging the limb through water.
  if (surface.water) {
    foot = desired;
    surface = sampleSurface(sampleTerrain, foot.x, foot.y);
    planted = false;
    swing = Math.max(swing, Math.max(0, liftHeight) * 0.2);
    swingStart = null;
    swingTarget = null;
  }
  return {
    x: foot.x, y: foot.y, z: surface.height + Math.max(0, footRadius) + swing,
    planted, swing, phase: p, swingStart, swingTarget, normal: surface.normal,
    traction: surface.traction, material: surface.material, water: surface.water
  };
}

export function centipedeGaitParameters(agent) {
  const speed = Math.hypot(Number(agent?.vx) || 0, Number(agent?.vy) || 0);
  const legSpeed = clamp(Number(agent?.traits?.legSpeed ?? 1), 0.45, 1.8);
  return {
    gaitFrequency: clamp((0.012 + speed * 0.018) * legSpeed, 0.012, 0.085),
    strideLength: clamp(0.5 + speed * 0.2, 0.5, 1.35),
    stanceRatio: clamp(0.72 - speed * 0.055, 0.58, 0.72)
  };
}

export function buildGroundedLegTargets({
  segments = [], tick = 0, gaitFrequency = 0.035, strideLength = 1,
  legLength = 1, lateralOffset = 0.8, liftHeight = 0.3, stanceRatio = 0.62,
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
        stanceRatio, footRadius: radius * 0.06
      });
      const bend = radius * (0.28 + clamp(legLength, 0.45, 1.8) * 0.12);
      const outwardX = -Math.sin(heading) * side;
      const outwardY = Math.cos(heading) * side;
      feet[key] = { ...foot, segmentIndex: index, side, hip: { x: segment.x, y: segment.y, z: finiteOrZero(segment.z) + radius * 0.35 }, knee: { x: (segment.x + foot.x) * 0.5 + outwardX * bend, y: (segment.y + foot.y) * 0.5 + outwardY * bend, z: foot.z + legLength * radius * 0.35 } };
    }
  }
  return feet;
}
function finiteOrZero(value) { return Number.isFinite(value) ? value : 0; }


/** Convert grounded 3D foot targets into validated 2D render segments. */
export function groundedLegRenderSegments(agent) {
  if (!agent || agent.dead || !Array.isArray(agent.groundedFeet)) return [];
  return agent.groundedFeet.filter(foot =>
    foot && foot.planted !== undefined &&
    [foot.hip?.x, foot.hip?.y, foot.knee?.x, foot.knee?.y, foot.x, foot.y, foot.z]
      .every(Number.isFinite)
  ).map(foot => ({
    segmentIndex: foot.segmentIndex,
    side: foot.side,
    planted: !!foot.planted,
    material: foot.material || "soil",
    hip: { x: foot.hip.x, y: foot.hip.y },
    knee: { x: foot.knee.x, y: foot.knee.y },
    foot: { x: foot.x, y: foot.y },
    height: foot.z
  }));
}

/** Draw the terrain-sampled hip-knee-foot chain in world coordinates. */
export function drawGroundedCentipedeLegs(ctx, agent) {
  if (!ctx || !agent || agent.dead) return 0;
  const legs = groundedLegRenderSegments(agent);
  if (!legs.length) return 0;
  const hue = Number(agent.traits?.hue ?? 195);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const leg of legs) {
    ctx.beginPath();
    ctx.moveTo(leg.hip.x, leg.hip.y);
    ctx.lineTo(leg.knee.x, leg.knee.y);
    ctx.lineTo(leg.foot.x, leg.foot.y);
    ctx.strokeStyle = leg.planted
      ? `hsl(${(hue + 8) % 360} 48% 35%)`
      : `hsla(${(hue + 8) % 360} 48% 55% / .72)`;
    ctx.lineWidth = Math.max(0.45, (Number(agent.radius) || 2) * 0.12);
    ctx.stroke();
    ctx.fillStyle = leg.planted ? "rgba(220,245,235,.8)" : "rgba(180,215,230,.65)";
    ctx.beginPath();
    ctx.arc(leg.knee.x, leg.knee.y, Math.max(0.35, (Number(agent.radius) || 2) * 0.075), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(leg.foot.x, leg.foot.y, Math.max(0.3, (Number(agent.radius) || 2) * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return legs.length;
}
