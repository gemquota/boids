// Centipede-specific appendage anatomy and metachronal gait.
// Geometry is derived from the same articulated body points used by collision/rendering.
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Two-phase metachronal gait: a long planted stance followed by a lifted
 * recovery swing. Stride is expressed in the segment's local forward axis. */
export function metachronalLegPose(phase, stanceRatio = 0.66) {
  const cycle = ((Number(phase) || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const stanceEnd = Math.PI * 2 * clamp(stanceRatio, 0.5, 0.82);
  if (cycle < stanceEnd) {
    const progress = cycle / stanceEnd;
    return { stance: true, footContact: true, stanceWeight: 1, stride: 1 - progress * 2, lift: 0 };
  }
  const progress = (cycle - stanceEnd) / (Math.PI * 2 - stanceEnd);
  return { stance: false, footContact: false, stanceWeight: 0, stride: -1 + progress * 2, lift: Math.sin(progress * Math.PI) };
}

export function centipedeAppendageGeometry(agent, tick = 0) {
  if (!agent || agent.dead) return { legs: [], antennae: [], forcipules: [], eyes: [] };
  const body = agent.bodySegments || [];
  const count = Math.max(1, Math.min(256, Number(agent.segments) || body.length || 1));
  const traits = agent.traits || {};
  const legLength = clamp(Number(traits.legLength ?? 1), 0.5, 2) * 0.88;
  const pairCount = clamp(Math.round(Number(traits.legCount ?? 1)), 1, 2);
  const legThickness = clamp(Number(traits.legThickness ?? 1), .4, 2);
  const legCurvature = clamp(Number(traits.legCurvature ?? 1), 0, 2);
  const legSpacing = clamp(Number(traits.legSpacing ?? 1), .4, 2);
  const antennaLength = clamp(Number(traits.antennaLength ?? 1), 0.5, 2);
  const bodyFlexibility = clamp(Number(traits.bodyFlexibility ?? 1), 0.4, 1.8);
  const radius = Math.max(1.2, Number(agent.phenotype?.radius ?? agent.radius ?? 2) * (agent.massScale || 1));
  const legs = [];

  // One walking-leg pair per trunk segment. The alternating phase travels
  // posteriorly as a metachronal wave rather than all legs cycling together.
  for (let index = 1; index < count; index++) {
    const point = body[index];
    if (!point) continue;
    const taper = 0.96 - 0.24 * (index / Math.max(1, count - 1));
    const segmentRadius = radius * 0.58 * taper;
    const heading = Number.isFinite(point.angle)
      ? point.angle + Math.PI
      : Math.atan2((body[index - 1]?.y ?? agent.y) - point.y, (body[index - 1]?.x ?? agent.x) - point.x);
    for (let pair = 0; pair < pairCount; pair++) for (const side of [-1, 1]) {
      const speed = Math.hypot(agent.vx || 0, agent.vy || 0);
      const frequency = clamp(Number(traits.gaitFrequency ?? 1) * (0.7 + speed * 0.09), 0.35, 2.4);
      const moving = speed > 0.035;
      const phase = tick * 0.31 * frequency - index * 0.72 + (side > 0 ? Math.PI : 0) + (agent.id || 0) * 0.17;
      const gait = moving ? metachronalLegPose(phase) : { stance: true, footContact: true, stanceWeight: 1, stride: 0, lift: 0 };
      const stride = gait.stride * (0.75 + bodyFlexibility * 0.25);
      const lift = gait.lift;
      const s = segmentRadius;
      const forward = stride * s * 0.9 * legLength;
      const longitudinalOffset = (pair - (pairCount - 1) * .5) * s * .48;
      const bend = (legCurvature - 1) * s * .22;
      const points = [
        [-s * 0.08 + longitudinalOffset, side * s * 0.42 * legSpacing],
        [forward * 0.24 - s * 0.08 + longitudinalOffset + bend, side * s * (0.92 + lift * 0.12) * legSpacing],
        [forward * 0.68 - s * 0.05 + longitudinalOffset - bend * .55, side * s * (1.48 + lift * 0.38) * legLength * legSpacing],
        [forward + longitudinalOffset, side * s * (1.82 + lift * 0.55) * legLength * legSpacing]
      ];
      legs.push({ segment: index, side, pair, x: point.x, y: point.y, angle: heading, points, lift, stride, stance: gait.stance, footContact: gait.footContact, stanceWeight: gait.stanceWeight, radius: s, thickness: legThickness });
    }
  }

  const heading = Math.atan2(agent.vy || 0, agent.vx || 1);
  const headRadius = radius * 0.5;
  const antennae = [-1, 1].map(side => {
    const phase = tick * 0.045 + (agent.id || 0) * 0.31 + side * 0.8;
    const length = headRadius * 2.9 * antennaLength;
    return {
      side,
      points: [
        [headRadius * 0.62, side * headRadius * 0.32],
        [headRadius * 1.12, side * headRadius * 0.78],
        [headRadius * (1.85 + Math.sin(phase) * 0.12), side * (headRadius * 1.2 + Math.cos(phase) * headRadius * 0.16)],
        [headRadius * (1.55 + Math.sin(phase + 0.7) * 0.2) + length * 0.45, side * (headRadius * 1.35 + Math.cos(phase + 0.7) * headRadius * 0.24)]
      ],
      angle: heading,
      thickness: clamp(Number(traits.antennaThickness ?? 1), .4, 2)
    };
  });

  const eyes = [];
  const eyeCount = clamp(Math.round(Number(traits.eyeCount ?? 1)), 1, 3);
  const eyeSize = clamp(Number(traits.eyeSize ?? 1), .4, 2);
  for (let index = 0; index < eyeCount; index++) for (const side of [-1, 1]) {
    eyes.push({ x: headRadius * (.34 + index * .2), y: side * headRadius * .48, radius: headRadius * .12 * eyeSize });
  }

  // The first trunk appendages are transformed into short paired venom claws
  // (forcipules), visually distinct from the walking legs.
  const forcipules = [-1, 1].map(side => ({
    side,
    points: [
      [headRadius * 0.48, side * headRadius * 0.36],
      [headRadius * 0.78, side * headRadius * 0.72],
      [headRadius * 0.62, side * headRadius * 1.02],
      [headRadius * 1.02, side * headRadius * 0.86]
    ]
  }));
  return { legs, antennae, forcipules, eyes };
}


/** Apply bounded world-space stance traction. A planted foot keeps its world
 * anchor until swing begins; anchor error produces a small translational and
 * rotational impulse on the next integration step. */
export function applyCentipedeFootTraction(agent, tick = 0, dt = 1, terrainAt = null) {
  if (!agent || agent.dead || !agent.bodySegments?.length) {
    if (agent) agent.footAnchors = null;
    return { contacts: 0, force: 0 };
  }
  const count = Math.max(1, Math.min(256, Number(agent.segments) || agent.bodySegments.length));
  if (!agent.footAnchors || agent.footAnchorSegments !== count) {
    agent.footAnchors = Object.create(null);
    agent.footAnchorSegments = count;
  }
  const anchors = agent.footAnchors;
  if (Math.hypot(agent.vx || 0, agent.vy || 0) <= 0.035) {
    agent.footAnchors = Object.create(null);
    return { contacts: 0, force: 0 };
  }
  let fx = 0, fy = 0, torque = 0, contacts = 0;
  if (Array.isArray(agent.groundedFeet) && agent.groundedFeet.length) {
    // Grounded targets are world-space anchors. Store their offset from the
    // segment hip at touchdown, then measure how far the body has moved away
    // from that planted point. Comparing two world-space foot positions alone
    // would always produce zero force because the target remains stationary.
    for (const foot of agent.groundedFeet) {
      const key = `ground:${foot.segmentIndex}:${foot.side}`;
      if (!foot.planted || !foot.hip || !Number.isFinite(foot.hip.x) || !Number.isFinite(foot.hip.y)) {
        delete anchors[key];
        continue;
      }
      const surface = terrainAt?.(foot.x, foot.y) || {};
      if (surface.water) { delete anchors[key]; continue; }
      let anchor = anchors[key];
      if (!anchor) {
        anchors[key] = anchor = {
          x: foot.x, y: foot.y, hipX: foot.hip.x, hipY: foot.hip.y
        };
        continue;
      }
      const expectedX = foot.hip.x + (anchor.x - anchor.hipX);
      const expectedY = foot.hip.y + (anchor.y - anchor.hipY);
      const dx = anchor.x - expectedX, dy = anchor.y - expectedY;
      const error = Math.hypot(dx, dy);
      if (error < 0.015) continue;
      const gain = clamp(Math.max(0, Number(dt) || 0) * 0.10 * clamp(surface.traction ?? foot.traction ?? 0.8, 0.05, 1), 0, 0.18);
      let ix = dx * gain, iy = dy * gain;
      const magnitude = Math.hypot(ix, iy);
      if (magnitude > 0.42) { ix *= 0.42 / magnitude; iy *= 0.42 / magnitude; }
      fx += ix; fy += iy;
      torque += (foot.hip.x - agent.x) * iy - (foot.hip.y - agent.y) * ix;
      contacts++;
    }
  } else {
    const anatomy = centipedeAppendageGeometry(agent, tick);
    for (const leg of anatomy.legs) {
      const key = `anatomy:${leg.segment}:${leg.pair || 0}:${leg.side}`;
      if (!leg.stance) { delete anchors[key]; continue; }
      const tip = leg.points[3], c = Math.cos(leg.angle), s = Math.sin(leg.angle);
      const x = leg.x + tip[0] * c - tip[1] * s;
      const y = leg.y + tip[0] * s + tip[1] * c;
      const surface = terrainAt?.(x, y) || {};
      if (surface.water) { delete anchors[key]; continue; }
      let anchor = anchors[key];
      if (!anchor) { anchors[key] = anchor = { x, y }; continue; }
      const dx = anchor.x - x, dy = anchor.y - y;
      const error = Math.hypot(dx, dy);
      if (error < 0.015) continue;
      const gain = clamp(Math.max(0, Number(dt) || 0) * 0.10 * clamp(surface.traction ?? 0.8, 0.05, 1), 0, 0.18);
      let ix = dx * gain, iy = dy * gain;
      const magnitude = Math.hypot(ix, iy);
      if (magnitude > 0.42) { ix *= 0.42 / magnitude; iy *= 0.42 / magnitude; }
      fx += ix; fy += iy;
      torque += (x - agent.x) * iy - (y - agent.y) * ix;
      contacts++;
    }
  }
  if (contacts) {
    const scale = 1 / contacts;
    const impulseX = clamp(fx * scale, -0.32, 0.32);
    const impulseY = clamp(fy * scale, -0.32, 0.32);
    agent.vx = (Number(agent.vx) || 0) + impulseX;
    agent.vy = (Number(agent.vy) || 0) + impulseY;
    agent.spin = clamp((Number(agent.spin) || 0) + torque * scale * 0.0008, -0.12, 0.12);
    return { contacts, force: Math.hypot(impulseX, impulseY) };
  }
  return { contacts: 0, force: 0 };
}

function strokePolyline(ctx, points) {
  if (!points?.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
}

export function drawCentipedeAppendages(ctx, agent, { tick = 0, radius = 2, dead = false, drawLegs = true } = {}) {
  if (!ctx || !agent || dead || agent.dead) return;
  const anatomy = centipedeAppendageGeometry(agent, tick);
  const hue = Number(agent.traits?.hue ?? 195);
  const limb = `hsl(${(hue + 8) % 360} 46% 34%)`;
  const highlight = `hsla(${(hue + 12) % 360} 72% 76% / .72)`;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (drawLegs) for (const leg of anatomy.legs) {
    ctx.save();
    ctx.translate(leg.x, leg.y);
    ctx.rotate(leg.angle);
    const width = Math.max(0.38, leg.radius * 0.16 * (leg.thickness ?? 1));
    ctx.strokeStyle = limb;
    ctx.lineWidth = width;
    strokePolyline(ctx, leg.points);
    ctx.strokeStyle = highlight;
    ctx.lineWidth = Math.max(0.25, width * 0.28);
    strokePolyline(ctx, [leg.points[0], leg.points[1], leg.points[2]]);
    for (const joint of [leg.points[1], leg.points[2]]) {
      ctx.fillStyle = limb;
      ctx.beginPath();
      ctx.arc(joint[0], joint[1], Math.max(0.28, leg.radius * 0.105), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const headAngle = Math.atan2(agent.vy || 0, agent.vx || 1);
  ctx.save();
  ctx.translate(agent.x, agent.y);
  ctx.rotate(headAngle);
  ctx.strokeStyle = highlight;
  ctx.lineWidth = Math.max(0.35, radius * 0.095);
  for (const antenna of anatomy.antennae) {
    ctx.lineWidth = Math.max(0.35, radius * 0.095 * (antenna.thickness ?? 1));
    strokePolyline(ctx, antenna.points);
    const tip = antenna.points[antenna.points.length - 1];
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], Math.max(0.35, radius * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(220,250,245,.9)";
  for (const eye of anatomy.eyes || []) {
    ctx.beginPath();
    ctx.arc(eye.x, eye.y, Math.max(.3, eye.radius), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#15252a";
    ctx.beginPath();
    ctx.arc(eye.x + radius * .025, eye.y, Math.max(.18, eye.radius * .42), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(220,250,245,.9)";
  }
  ctx.strokeStyle = limb;
  ctx.lineWidth = Math.max(0.45, radius * 0.16);
  for (const claw of anatomy.forcipules) {
    strokePolyline(ctx, claw.points);
  }
  ctx.restore();
  ctx.restore();
}
