// Centipede-specific appendage anatomy and metachronal gait.
// Geometry is derived from the same articulated body points used by collision/rendering.
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function centipedeAppendageGeometry(agent, tick = 0) {
  if (!agent || agent.dead) return { legs: [], antennae: [], forcipules: [] };
  const body = agent.bodySegments || [];
  const count = Math.max(1, Math.min(128, Number(agent.segments) || body.length || 1));
  const traits = agent.traits || {};
  const legLength = clamp(Number(traits.legLength ?? 1), 0.5, 2);
  const antennaLength = clamp(Number(traits.antennaLength ?? 1), 0.5, 2);
  const bodyFlexibility = clamp(Number(traits.bodyFlexibility ?? 1), 0.4, 1.8);
  const bodyFlexibility = clamp(Number(traits.bodyFlexibility ?? 1), 0.4, 1.8);
  const radius = Math.max(1.2, Number(agent.phenotype?.radius ?? agent.radius ?? 2) * (agent.massScale || 1));
  const legs = [];

  // One walking-leg pair per trunk segment. The alternating phase travels
  // posteriorly as a metachronal wave rather than all legs cycling together.
  for (let index = 1; index < count; index++) {
    const point = body[index];
    if (!point) continue;
    const taper = 0.96 - 0.24 * (index / Math.max(1, count - 1));
    const segmentRadius = radius * 0.29 * taper;
    const heading = Number.isFinite(point.angle)
      ? point.angle + Math.PI
      : Math.atan2((body[index - 1]?.y ?? agent.y) - point.y, (body[index - 1]?.x ?? agent.x) - point.x);
    for (const side of [-1, 1]) {
      const phase = tick * 0.31 - index * 0.72 + (side > 0 ? Math.PI : 0) + (agent.id || 0) * 0.17;
      const stride = Math.cos(phase) * (0.75 + bodyFlexibility * 0.25);
      const lift = Math.max(0, Math.sin(phase));
      const s = segmentRadius;
      const points = [
        [-s * 0.08, side * s * 0.42],
        [-s * (0.12 + stride * 0.12), side * s * (0.92 + lift * 0.12)],
        [-s * (0.52 + stride * 0.25) * legLength, side * s * (1.62 + lift * 0.28) * legLength],
        [-s * (0.88 + stride * 0.34) * legLength, side * s * (1.82 + lift * 0.34) * legLength]
      ];
      legs.push({ segment: index, side, x: point.x, y: point.y, angle: heading, points, lift, stride, radius: s });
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
      angle: heading
    };
  });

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
  return { legs, antennae, forcipules };
}

function strokePolyline(ctx, points) {
  if (!points?.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
}

export function drawCentipedeAppendages(ctx, agent, { tick = 0, radius = 2, dead = false } = {}) {
  if (!ctx || !agent || dead || agent.dead) return;
  const anatomy = centipedeAppendageGeometry(agent, tick);
  const hue = Number(agent.traits?.hue ?? 195);
  const limb = `hsl(${(hue + 8) % 360} 46% 34%)`;
  const highlight = `hsla(${(hue + 12) % 360} 72% 76% / .72)`;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const leg of anatomy.legs) {
    ctx.save();
    ctx.translate(leg.x, leg.y);
    ctx.rotate(leg.angle);
    const width = Math.max(0.38, leg.radius * 0.16);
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
    strokePolyline(ctx, antenna.points);
    const tip = antenna.points[antenna.points.length - 1];
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], Math.max(0.35, radius * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = limb;
  ctx.lineWidth = Math.max(0.45, radius * 0.16);
  for (const claw of anatomy.forcipules) {
    strokePolyline(ctx, claw.points);
  }
  ctx.restore();
  ctx.restore();
}
