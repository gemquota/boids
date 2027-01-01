import { createContactRecord, solveContactImpulse } from "./contact-physics.js";
// Segment art follows a heritable three-stage morphology tree:
// common base -> one of six branch forms -> one of six deeper variants.
export const MORPHOLOGY_BRANCHES = Object.freeze([
  { id: 0, name: "Interlocking carapace", description: "Armour and overlapping plates" },
  { id: 1, name: "Swept paddle fins and legs", description: "Propulsion and locomotion structures" },
  { id: 2, name: "Pleural spine array", description: "Spines, barbs and defensive structures" },
  { id: 3, name: "Photosynthetic frond disc", description: "Fronds, sacs and plant-like structures" },
  { id: 4, name: "Focusing ocellus lens", description: "Optical and sensory structures" },
  { id: 5, name: "Faceted mineral lattice", description: "Mineralised plates and crystalline structures" }
]);

const FORM_COUNT = 6;
const STAGE_ONE_OFFSET = 1;
const STAGE_TWO_OFFSET = STAGE_ONE_OFFSET + MORPHOLOGY_BRANCHES.length * FORM_COUNT;
const STAGE_THREE_OFFSET = STAGE_TWO_OFFSET + MORPHOLOGY_BRANCHES.length * FORM_COUNT * FORM_COUNT;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const randomIndex = (random, length) => Math.min(length - 1, Math.floor(random() * length));

export const CENTIPEDE_SPRITES = [
  { index: 0, stage: 0, name: "Base segment", src: "./art/segments/base.webp" }
];

for (let branch = 0; branch < MORPHOLOGY_BRANCHES.length; branch++) {
  for (let form = 0; form < FORM_COUNT; form++) {
    const index = CENTIPEDE_SPRITES.length;
    CENTIPEDE_SPRITES.push({
      index, stage: 1, branch, form,
      name: MORPHOLOGY_BRANCHES[branch].name,
      src: `./art/segments/level1/b${branch + 1}/f${form}.webp`
    });
  }
}
for (let branch = 0; branch < MORPHOLOGY_BRANCHES.length; branch++) {
  for (let form = 0; form < FORM_COUNT; form++) {
    for (let variant = 0; variant < FORM_COUNT; variant++) {
      const index = CENTIPEDE_SPRITES.length;
      CENTIPEDE_SPRITES.push({
        index, stage: 2, branch, form, variant,
        name: MORPHOLOGY_BRANCHES[branch].name,
        src: `./art/segments/level2/b${branch + 1}/f${form}/v${variant}.webp`
      });
    }
  }
}

for (let branch = 0; branch < MORPHOLOGY_BRANCHES.length; branch++) {
  for (let form = 0; form < FORM_COUNT; form++) {
    for (let variant = 0; variant < FORM_COUNT; variant++) {
      for (let apex = 0; apex < FORM_COUNT; apex++) {
        const index = CENTIPEDE_SPRITES.length;
        CENTIPEDE_SPRITES.push({
          index, stage: 3, branch, form, variant, apex,
          name: MORPHOLOGY_BRANCHES[branch].name,
          src: `./art/segments/level3/b${branch + 1}/f${form}/v${variant}/a${apex}.webp`
        });
      }
    }
  }
}

function morphologyIndex(morphology = {}) {
  const branch = clamp(Math.floor(morphology.branch ?? 0), 0, 5);
  const form = clamp(Math.floor(morphology.form ?? 0), 0, 5);
  const variant = clamp(Math.floor(morphology.variant ?? 0), 0, 5);
  const apex = clamp(Math.floor(morphology.apex ?? 0), 0, 5);
  return { branch, form, variant, apex };
}

export function centipedeProgression(morphology) {
  const { branch, form, variant, apex } = morphologyIndex(morphology);
  const branchForm = branch * FORM_COUNT + form;
  const branchFormVariant = branchForm * FORM_COUNT + variant;
  return [
    0,
    STAGE_ONE_OFFSET + branchForm,
    STAGE_TWO_OFFSET + branchFormVariant,
    STAGE_THREE_OFFSET + branchFormVariant * FORM_COUNT + apex
  ];
}

export function centipedeSpriteIndex(morphology, segmentAge = 0) {
  const path = centipedeProgression(morphology);
  if (segmentAge < 900) return path[0];
  if (segmentAge < 4200) return path[1];
  if (segmentAge < 11000) return path[2];
  return path[3];
}

export function createCentipedeMorphology(traits = {}, random = Math.random) {
  const speed = clamp(Number(traits.speed ?? 1), 0.25, 2);
  const perception = clamp(Number(traits.perception ?? 1), 0.25, 2);
  const metabolism = clamp(Number(traits.metabolism ?? 1), 0.25, 2);
  const fertility = clamp(Number(traits.fertility ?? 1), 0.25, 2);
  const hue = Number(traits.hue ?? 190);
  const greenAffinity = clamp(1 - Math.abs(hue - 155) / 85, 0, 1);
  const weights = [
    1.1 + (1.4 - speed) * 0.3,
    0.6 + speed * 0.9,
    0.85 + fertility * 0.15,
    0.65 + greenAffinity * 0.65 + (1.2 - metabolism) * 0.2,
    0.65 + perception * 0.9,
    0.65 + metabolism * 0.7
  ];
  let choice = random() * weights.reduce((sum, weight) => sum + weight, 0);
  let branch = weights.length - 1;
  for (let i = 0; i < weights.length; i++) {
    choice -= weights[i];
    if (choice <= 0) { branch = i; break; }
  }
  return {
    branch,
    form: randomIndex(random, FORM_COUNT),
    variant: randomIndex(random, FORM_COUNT),
    apex: randomIndex(random, FORM_COUNT)
  };
}

export function inheritCentipedeMorphology(first = {}, second = {}, random = Math.random) {
  const a = morphologyIndex(first);
  const b = morphologyIndex(second);
  let branch = random() < 0.5 ? a.branch : b.branch;
  const matching = [a, b].filter(parent => parent.branch === branch);
  let form = matching.length
    ? matching[randomIndex(random, matching.length)].form
    : randomIndex(random, FORM_COUNT);
  let variant = matching.length
    ? matching[randomIndex(random, matching.length)].variant
    : randomIndex(random, FORM_COUNT);
  let apex = matching.length
    ? matching[randomIndex(random, matching.length)].apex
    : randomIndex(random, FORM_COUNT);

  if (random() < 0.035) {
    branch = randomIndex(random, MORPHOLOGY_BRANCHES.length);
    form = randomIndex(random, FORM_COUNT);
    variant = randomIndex(random, FORM_COUNT);
    apex = randomIndex(random, FORM_COUNT);
  } else {
    if (random() < 0.12) form = randomIndex(random, FORM_COUNT);
    if (random() < 0.18) variant = randomIndex(random, FORM_COUNT);
    if (random() < 0.22) apex = randomIndex(random, FORM_COUNT);
  }
  return { branch, form, variant, apex };
}

export const CENTIPEDE_STAGE_SEGMENT_LIMITS=Object.freeze({
  hatchling:Object.freeze([1,8]), juvenile:Object.freeze([8,16]),
  subadult:Object.freeze([16,32]), adult:Object.freeze([32,48]),
  greater:Object.freeze([48,64]), elder:Object.freeze([64,128]),
  ancient:Object.freeze([128,256])
});

export function maximumDevelopmentalSegmentCount(stage="hatchling",traits={}) {
  const [,baseMaximum]=CENTIPEDE_STAGE_SEGMENT_LIMITS[stage]||CENTIPEDE_STAGE_SEGMENT_LIMITS.ancient;
  return Math.min(768,Math.max(1,Math.floor(baseMaximum*clamp(Number(traits.maximumLength??1),1,3))));
}
export function developmentalSegmentCount(stage="hatchling", progress=0, traits={}) {
  const [minimum]=CENTIPEDE_STAGE_SEGMENT_LIMITS[stage]||CENTIPEDE_STAGE_SEGMENT_LIMITS.ancient;
  const maximum=maximumDevelopmentalSegmentCount(stage,traits);
  const countPotential=clamp(Number(traits.segmentCount??1),.5,2),bodyPotential=clamp(Number(traits.bodyLength??1),.5,2),regionalPotential=clamp(Number(traits.regionalGrowth??1),0,2),flexibility=clamp(Number(traits.developmentalFlexibility??1),.4,2);
  const efficiency=clamp(Number(traits.segmentGrowth??1)*Number(traits.growthEfficiency??1)*Number(traits.maturationRate??1)*flexibility,.35,3.5);
  const shapedProgress=Math.pow(clamp(Number(progress)||0,0,1),1/efficiency);
  const modifier=clamp(.72+.18*countPotential+.12*bodyPotential+.08*regionalPotential,.65,1.45);
  return Math.max(minimum,Math.min(maximum,minimum+Math.floor((maximum-minimum)*clamp(shapedProgress*modifier,0,1)+1e-9)));
}

export function centipedeSegmentCount(mass = 0.7, traits = {}) {
  const cap = maximumDevelopmentalSegmentCount("ancient", traits);
  return Math.max(1, Math.min(cap, 1 + Math.floor((Math.max(0.7, mass) - 0.7) * 8.5)));
}

// Growth combines food availability, physical condition, age and inherited
// growth efficiency. High metabolism diverts more resources away from growth.
export function growCentipedeMass(mass = 0.7, energy = 0.7, dt = 1, traits = {}, age = 0, health = 1) {
  const current = clamp(Number(mass) || 0.7, 0.7, 10);
  const nutrition = clamp((Number(energy) - 0.3) / 0.7, 0, 1);
  const condition = clamp(Number.isFinite(health) ? health : 1, 0.2, 1);
  const inheritedGrowth = clamp(Number(traits.segmentGrowth ?? 1), 0.65, 1.45);
  const metabolicCost = clamp(1.15 - ((Number(traits.metabolism ?? 1) - 1) * 0.3), 0.7, 1.3);
  const developmentalWindow = clamp(1 - Math.max(0, age) / 26000, 0.08, 1);
  const increment = 0.00072 * nutrition * condition * inheritedGrowth * metabolicCost * developmentalWindow * Math.max(0, dt);
  return Math.min(10, current + increment);
}

export function initializeCentipede(agent, random = Math.random) {
  if (!agent.morphology) agent.morphology = createCentipedeMorphology(agent.traits, random);
  agent.mass = 0.7;
  agent.segments = [{ bornAt: 0 }];
  agent.trail = [{ x: agent.x, y: agent.y }];
  return agent;
}

export function advanceCentipede(agent, dt = 1, width = Infinity, height = Infinity) {
  if (!agent.segments?.length) initializeCentipede(agent);
  agent.mass = growCentipedeMass(agent.mass, agent.energy, dt, agent.traits, agent.age, agent.health);
  const desired = centipedeSegmentCount(agent.mass, agent.traits);
  while (agent.segments.length < desired) agent.segments.push({ bornAt: agent.age });

  const trail = agent.trail || (agent.trail = [{ x: agent.x, y: agent.y }]);
  const last = trail[0];
  const headX = Number.isFinite(width) ? ((last.x % width) + width) % width : last.x;
  const headY = Number.isFinite(height) ? ((last.y % height) + height) % height : last.y;
  let dx = agent.x - headX, dy = agent.y - headY;
  if (Number.isFinite(width) && dx > width / 2) dx -= width;
  if (Number.isFinite(width) && dx < -width / 2) dx += width;
  if (Number.isFinite(height) && dy > height / 2) dy -= height;
  if (Number.isFinite(height) && dy < -height / 2) dy += height;
  if (dx * dx + dy * dy >= 4) trail.unshift({ x: last.x + dx, y: last.y + dy });
  const maxPoints = Math.max(24, desired * 8 + 8);
  if (trail.length > maxPoints) trail.length = maxPoints;
}

// Build one cumulative-distance index per body update. Repeated samples then use
// binary search instead of rescanning the entire movement history for every link.
export function createCentipedeTrailSampler(trail) {
  if (!trail?.length) return () => ({ x: 0, y: 0, angle: 0 });
  const cumulative = new Float64Array(trail.length);
  for (let i = 1; i < trail.length; i++) {
    const dx = trail[i].x - trail[i - 1].x, dy = trail[i].y - trail[i - 1].y;
    cumulative[i] = cumulative[i - 1] + Math.hypot(dx, dy);
  }
  return distance => {
    const target = Math.max(0, Number(distance) || 0);
    let lo = 0, hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cumulative[mid] < target) lo = mid + 1; else hi = mid;
    }
    const index = Math.max(1, lo), a = trail[index - 1], b = trail[index];
    const span = cumulative[index] - cumulative[index - 1];
    if (!(span > 0)) return { x: b.x, y: b.y, angle: Math.atan2(b.y - a.y, b.x - a.x) };
    const t = clamp((target - cumulative[index - 1]) / span, 0, 1);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  };
}

// Return the point and local heading at a distance behind the head.
export function sampleCentipedeTrail(trail, distance, spacing = 10) {
  if (!trail?.length) return { x: 0, y: 0, angle: 0 };
  let remaining = distance;
  for (let i = 0; i < trail.length - 1; i++) {
    const a = trail[i], b = trail[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
    if (length >= remaining && length > 0) {
      const t = remaining / length;
      return { x: a.x + dx * t, y: a.y + dy * t, angle: Math.atan2(dy, dx) };
    }
    remaining -= length;
  }
  const a = trail[trail.length - 1], b = trail[Math.max(0, trail.length - 2)];
  return { x: a.x, y: a.y, angle: Math.atan2(a.y - b.y, a.x - b.x) };
}


/** Centi-derived collision power: mass, attack, damage and defence determine
 * how much an organism yields when two articulated bodies make contact. */
export function effectiveBodyPower(agent) {
  const mass = Math.max(0.12, Number(agent?.mass) || 1);
  const attack = Math.max(0.15, Number(agent?.traits?.attack) || 1);
  const defence = Math.max(0.15, Number(agent?.traits?.defense) || 1);
  const damage = Math.max(0.15, Number(agent?.traits?.damage) || 0.4);
  const tier = Number(agent?.ascensionTier) || 0;
  const tierMultiplier = tier >= 3 ? 1.85 : tier === 2 ? 1.35 : 1;
  return {
    offense: mass * (0.4 + attack * 0.65 + damage * 0.35) * tierMultiplier,
    resistance: mass * (0.4 + defence * 0.75 + attack * 0.25) * tierMultiplier
  };
}

export function impactDisplacementShare(actorPower, targetResistance) {
  const a = Math.max(0.01, Number(actorPower) || 1);
  const b = Math.max(0.01, Number(targetResistance) || 1);
  const ap = a * a * Math.sqrt(a), bp = b * b * Math.sqrt(b);
  return ap / (ap + bp);
}

export function ensureSegmentDisplacements(agent, count) {
  if (!Array.isArray(agent.segDispX) || agent.segDispX.length !== count) {
    const oldX = Array.isArray(agent.segDispX) ? agent.segDispX : [];
    const oldY = Array.isArray(agent.segDispY) ? agent.segDispY : [];
    agent.segDispX = Array.from({ length: count }, (_, i) => Number(oldX[i]) || 0);
    agent.segDispY = Array.from({ length: count }, (_, i) => Number(oldY[i]) || 0);
  }
}

export function coupleSegmentDisplacement(body, hitIndex, dx, dy, transferBodyMotion = true) {
  const points = body.points, count = points.length;
  if (!count || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
  const agent = body.agent;
  ensureSegmentDisplacements(agent, count);
  const span = Math.max(1.8, Math.min(6, count * 0.16));
  const reach = Math.ceil(span * 2.5);
  const maxDisplacement = Math.max(2.5, body.radius * 2.2);
  for (let i = Math.max(1, hitIndex - reach); i <= Math.min(count - 1, hitIndex + reach); i++) {
    const falloff = Math.exp(-Math.abs(i - hitIndex) / span);
    const ox = dx * falloff, oy = dy * falloff;
    points[i].x += ox;
    points[i].y += oy;
    agent.segDispX[i] = clamp((agent.segDispX[i] || 0) + ox * 0.72, -maxDisplacement, maxDisplacement);
    agent.segDispY[i] = clamp((agent.segDispY[i] || 0) + oy * 0.72, -maxDisplacement, maxDisplacement);
  }
  if (transferBodyMotion && (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002)) {
    const proximity = Math.max(0.18, 1 - hitIndex / Math.max(1, count) * 0.55);
    const maxWaveVelocity = Math.max(2, body.radius * 0.95);
    agent.waveVx = clamp((agent.waveVx || 0) + dx * 0.18 * proximity, -maxWaveVelocity, maxWaveVelocity);
    agent.waveVy = clamp((agent.waveVy || 0) + dy * 0.18 * proximity, -maxWaveVelocity, maxWaveVelocity);
  }
}


/** Seed a bounded travelling deformation wave from a physical combat impact. */
export function triggerCentipedeWave(agent, hitIndex, nx, ny, amplitude = 1, options = {}) {
  if (!agent || agent.dead) return null;
  const count = Math.max(1, Math.min(768, Number(agent.segments) || agent.bodySegments?.length || 1));
  const segment = clamp(Math.round(Number(hitIndex) || 0), 0, count - 1);
  const length = Math.hypot(Number(nx) || 0, Number(ny) || 0) || 1;
  const ux = (Number(nx) || 0) / length, uy = (Number(ny) || 0) / length;
  const radius = Math.max(1.5, Number(options.radius) || (agent.phenotype?.radius || agent.radius || 2) * (agent.massScale || 1));
  const strength = clamp(Number(amplitude) || 0, 0, radius * 1.8);
  if (strength < .04) return null;
  const waves = agent.collisionWaves || (agent.collisionWaves = []);
  if (!options.force) {
    for (const wave of waves) {
      if (wave.age < 2 && Math.abs(wave.segment - segment) <= 2) {
        if (strength > wave.amplitude) {
          wave.amplitude = Math.min(radius * 1.8, (wave.amplitude + strength) * .68);
          wave.nx = ux; wave.ny = uy;
        }
        return wave;
      }
    }
  }
  const packet = { segment, nx: ux, ny: uy, amplitude: strength, age: 0, phase: Number(options.phase) || (Number(agent.id) || 0) * .17 };
  waves.push(packet);
  if (waves.length > 8) waves.shift();
  return packet;
}

/**
 * Project one articulated link back into its permitted length interval.
 * Interior links split positional correction between both endpoints; the head
 * remains anchored to the organism's authoritative position.
 */
export function solveSegmentDistanceConstraint(a, b, minimum, maximum, weightA = 0.5, weightB = 0.5, relaxation = 1) {
  if (!a || !b) return 0;
  const dx = b.x - a.x, dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  if (!Number.isFinite(distance) || distance < 1e-8) return 0;
  const target = distance < minimum ? minimum : distance > maximum ? maximum : distance;
  if (target === distance) return 0;
  const totalWeight = Math.max(1e-8, weightA + weightB);
  const correction = (distance - target) / distance * clamp(Number(relaxation) || 0, 0, 1);
  const moveA = correction * (weightA / totalWeight);
  const moveB = correction * (weightB / totalWeight);
  a.x += dx * moveA; a.y += dy * moveA;
  b.x -= dx * moveB; b.y -= dy * moveB;
  return Math.abs(distance - target);
}

function shiftSegmentTrail(trail, dx, dy, tailShare = 0.65) {
  if (!Array.isArray(trail) || !trail.length || (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6)) return;
  const denominator = Math.max(1, trail.length - 1);
  for (let i = 0; i < trail.length; i++) {
    const share = 1 - (1 - tailShare) * (i / denominator);
    trail[i].x += dx * share;
    trail[i].y += dy * share;
  }
}

// Build a distance-spaced articulated body and resolve segment/body contacts.
// Sprite overlap is intentional: smaller body plates sit close together behind the larger head.
export function updateCentipedeBodies(agents, { cellSize = 24, iterations = 3, width = Infinity, height = Infinity, tick = 0, segmentSpacing = .56, undulationFrequency = .12, undulationAmplitude = .32, terrainAt = null, projectToLand = null, terrainProjection = .72, dt = 1 } = {}) {
  const bodies = [];
  for (const agent of agents) {
    if (agent.dead) continue;
    const count = Math.max(1, Math.min(768, Number(agent.segments) || 1));
    const radius = Math.max(1.5, (agent.phenotype?.radius || agent.radius || 2) * (agent.massScale || 1));
    const flexibility = clamp(Number(agent.traits?.bodyFlexibility ?? 1), 0.4, 1.8);
    const spacing = radius * clamp(Number(segmentSpacing) || .56, .25, 1.8) * clamp(Number(agent.segmentSpacingScale ?? agent.phenotype?.segmentSpacingScale ?? agent.traits?.segmentSpacing ?? 1), .25, 1.8);
    const trail = agent.segmentTrail?.length ? agent.segmentTrail : [{ x: agent.x, y: agent.y }];
    const sampleTrail = createCentipedeTrailSampler(trail);
    const points = [{ x: agent.x, y: agent.y, angle: Math.atan2(agent.vy || 0, agent.vx || 1) }];
    for (let index = 1; index < count; index++) {
      const point = sampleTrail(index * spacing);
      const speed = Math.hypot(agent.vx || 0, agent.vy || 0);
      const gaitGain = clamp(.45 + speed * .65, .45, 1.5) * flexibility;
      const wave = Math.sin(tick * undulationFrequency - index * .72) * clamp(Number(undulationAmplitude) || .32, .18, .7) * gaitGain * radius * (index / Math.max(1, count - 1));
      points.push({ x: point.x - Math.sin(point.angle) * wave, y: point.y + Math.cos(point.angle) * wave, angle: point.angle });
    }
    // Persist impact deformation across ticks, with dt-stable exponential decay.
    if (Array.isArray(agent.segDispX) && Array.isArray(agent.segDispY)) {
      const limit = Math.min(count, agent.segDispX.length, agent.segDispY.length);
      const decay = Math.pow(0.84, Math.max(0, Number(dt) || 0));
      for (let i = 1; i < limit; i++) {
        const ox = agent.segDispX[i] || 0, oy = agent.segDispY[i] || 0;
        points[i].x += ox; points[i].y += oy;
        agent.segDispX[i] = ox * decay; agent.segDispY[i] = oy * decay;
      }
    }
    agent.bodySegments = points;
    // Capture the chain's local curvature before contacts are solved. Bend
    // constraints preserve this rest shape while still allowing the whole
    // organism to turn and undulate on the next simulation tick.
    const bendRestLengths = new Float32Array(Math.max(0, points.length - 2));
    for (let i = 1; i < points.length - 1; i++) {
      bendRestLengths[i - 1] = Math.hypot(points[i + 1].x - points[i - 1].x, points[i + 1].y - points[i - 1].y);
    }
    bodies.push({ agent, points, radius, spacing, flexibility, trail, bendRestLengths, preCollX: points[0].x, preCollY: points[0].y });
  }

  const parts = [];
  const contactPairs = [];
  for (const body of bodies) {
    body.power = effectiveBodyPower(body.agent);
    body.speed = Math.hypot(body.agent.vx || 0, body.agent.vy || 0);
  }
  for (const body of bodies) for (let index = 0; index < body.points.length; index++) {
    const point = body.points[index];
    const uniformity=clamp(Number(body.agent.phenotype?.segmentUniformity??.85),.1,1);
    const regional=clamp(Number(body.agent.phenotype?.regionalGrowth??1),0,2);
    const wave=1+Math.sin(index*.37+(Number(body.agent.id)||0)*.13)*(1-uniformity)*.08*regional;
    const taper=(.94-.20*(index/Math.max(1,body.points.length-1)))*wave;
    parts.push({ body, agent: body.agent, points: body.points, trail: body.trail, point, index, partIndex: parts.length, radius: body.radius * taper * (index ? .32 : .9) });
  }
  const cell = Math.max(12, cellSize), grid = new Map();
  const key = (x, y) => `${Math.floor(x / cell)}:${Math.floor(y / cell)}`;
  for (const part of parts) {
    const k = key(part.point.x, part.point.y);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(part);
  }
  for (const a of parts) {
    const gx = Math.floor(a.point.x / cell), gy = Math.floor(a.point.y / cell);
    for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) {
      for (const b of grid.get(`${x}:${y}`) || []) {
        // Each unordered pair is visited exactly once by its stable part index.
        // This avoids allocating pair-key strings and a large Set every tick.
        if (b.partIndex <= a.partIndex || (a.agent === b.agent && Math.abs(a.index - b.index) <= 2)) continue;
        let dx = b.point.x - a.point.x, dy = b.point.y - a.point.y;
        let distance = Math.hypot(dx, dy);
        const minimum = a.radius + b.radius;
        if (distance >= minimum) continue;
        contactPairs.push({ a, b });
        if (distance < 1e-5) { dx = .001; dy = 0; distance = .001; }
        const nx = dx / distance, ny = dy / distance, overlap = minimum - distance;
        const sameBody = a.agent === b.agent;
        const powerA = a.body.power, powerB = b.body.power;
        const driveA = powerA.offense * (0.78 + Math.min(1.3, a.body.speed * 0.35));
        const driveB = powerB.offense * (0.78 + Math.min(1.3, b.body.speed * 0.35));
        const shareA = sameBody ? 0.5 : impactDisplacementShare(driveB, powerA.resistance);
        const shareB = sameBody ? 0.5 : impactDisplacementShare(driveA, powerB.resistance);
        // Head plates are anchored to the authoritative organism position;
        // body-segment contacts distribute deformation through neighbouring links.
        const headWeightA = a.index === 0 ? 0.25 : 1;
        const headWeightB = b.index === 0 ? 0.25 : 1;
        const rawA = shareA * headWeightA, rawB = shareB * headWeightB;
        const total = rawA + rawB || 1;
        const coilScale = sameBody ? 0.58 : 1;
        const moveA = overlap * rawA / total * coilScale;
        const moveB = overlap * rawB / total * coilScale;
        if (a.index === 0) { a.point.x -= nx * moveA; a.point.y -= ny * moveA; a.agent.x = a.point.x; a.agent.y = a.point.y; }
        else coupleSegmentDisplacement(a, a.index, -nx * moveA, -ny * moveA, !sameBody && shareA > 0.02);
        if (b.index === 0) { b.point.x += nx * moveB; b.point.y += ny * moveB; b.agent.x = b.point.x; b.agent.y = b.point.y; }
        else coupleSegmentDisplacement(b, b.index, nx * moveB, ny * moveB, !sameBody && shareB > 0.02);
        if (sameBody) {
          if (overlap > 0.2) {
            const spring = Math.min(0.8, overlap * 0.22);
            a.agent.spin = (a.agent.spin || 0) + (((a.point.x - a.agent.x) * (-ny * spring) - (a.point.y - a.agent.y) * (-nx * spring)) * 0.008);
          }
          continue;
        }
        // Contact-point velocity includes each body's angular motion. Resolve normal
        // impulse with mass, then Coulomb-like tangential friction and torque.
        const armA={x:a.point.x-a.agent.x,y:a.point.y-a.agent.y},armB={x:b.point.x-b.agent.x,y:b.point.y-b.agent.y};
        const spinA=a.agent.spin||0,spinB=b.agent.spin||0;
        const avx=a.agent.vx-spinA*armA.y,avy=a.agent.vy+spinA*armA.x;
        const bvx=b.agent.vx-spinB*armB.y,bvy=b.agent.vy+spinB*armB.x;
        const rvx=bvx-avx,rvy=bvy-avy;
        const massA=Math.max(.05,(a.agent.mass||1)/Math.max(1,a.points.length)),massB=Math.max(.05,(b.agent.mass||1)/Math.max(1,b.points.length));
        const invA=1/massA,invB=1/massB;
        const inertiaA=Math.max(.02,(a.agent.mass||1)*Math.max(4,a.points.length*a.radius*a.radius)/12),inertiaB=Math.max(.02,(b.agent.mass||1)*Math.max(4,b.points.length*b.radius*b.radius)/12);
        const contact=createContactRecord({
          bodyA:a.agent.id,bodyB:b.agent.id,
          point:{x:(a.point.x+b.point.x)*.5,y:(a.point.y+b.point.y)*.5},
          normal:{x:nx,y:ny},penetration:overlap,
          relativeVelocity:{x:rvx,y:rvy},tick,
          materialA:"chitin",materialB:"chitin"
        });
        const solved=solveContactImpulse(contact,{
          leverA:armA,leverB:armB,inverseMassA:invA,inverseMassB:invB,
          inverseInertiaA:1/inertiaA,inverseInertiaB:1/inertiaB,
          restitution:.28,friction:.32,penetrationBias:overlap*.025
        });
        const j=solved.normalImpulse,ix=solved.impulse.x,iy=solved.impulse.y;
        if(j>0||Math.abs(solved.tangentImpulse)>1e-8){
          a.agent.vx-=ix*invA;a.agent.vy-=iy*invA;b.agent.vx+=ix*invB;b.agent.vy+=iy*invB;
          a.agent.spin=(a.agent.spin||0)-(armA.x*iy-armA.y*ix)/inertiaA;
          b.agent.spin=(b.agent.spin||0)+(armB.x*iy-armB.y*ix)/inertiaB;
          const totalImpulse=Math.hypot(ix,iy);
          a.agent.lastImpact={x:a.point.x,y:a.point.y,impulse:totalImpulse};
          b.agent.lastImpact={x:b.point.x,y:b.point.y,impulse:totalImpulse};
          a.agent.lastContact={...contact};b.agent.lastContact={...contact};
          // A real contact seeds a travelling deformation pulse at the struck
          // segment. It propagates down each articulated chain and decays.
          if(j>.025){
            const seedWave=(agent,index,sign)=>{agent.collisionWaves??=[];agent.collisionWaves.push({segment:index,nx:nx*sign,ny:ny*sign,amplitude:clamp(j*1.8,.12,2.8),age:0,phase:tick*.13});if(agent.collisionWaves.length>8)agent.collisionWaves.shift()};
            seedWave(a.agent,a.index,-1);seedWave(b.agent,b.index,1);
          }
          if(totalImpulse>.08){a.agent.impactFlash={x:a.point.x,y:a.point.y,impulse:totalImpulse,tick};b.agent.impactFlash={x:b.point.x,y:b.point.y,impulse:totalImpulse,tick}}
        }
      }
    }
  }

  // Keep the articulated chain within its overlap band after contact resolution.
  for (let pass = 0; pass < iterations; pass++) for (const body of bodies) {
    for (let i = 1; i < body.points.length; i++) {
      const previous = body.points[i - 1], point = body.points[i];
      const minimum = body.spacing * (1.25 / 1.65) * (1 + (1 - body.flexibility) * 0.08);
      const maximum = body.spacing * (1.85 / 1.65) * (1 + (body.flexibility - 1) * 0.08);
      // Keep the head fixed, but distribute correction across interior links.
      // This avoids accumulating all constraint error at the tail.
      solveSegmentDistanceConstraint(previous, point, minimum, maximum, i === 1 ? 0 : 0.5, 0.5);
    }
    // A softer second-neighbour constraint resists sharp kinks and buckling.
    // It uses each tick's pre-contact curvature as its rest shape, so turns
    // remain free instead of being pulled into a rigid straight line.
    for (let i = 1; i < body.points.length - 1; i++) {
      const rest = body.bendRestLengths[i - 1];
      if (!(rest > 1e-5)) continue;
      solveSegmentDistanceConstraint(
        body.points[i - 1], body.points[i + 1],
        rest * 0.94, rest * 1.06, 0.5, 0.5,
        clamp(0.22 / body.flexibility, 0.08, 0.35)
      );
    }
    // Re-project broadphase contacts after link and bend constraints.
    // Otherwise articulation can immediately recreate the penetration that
    // the earlier impulse solver just removed.
    for (const pair of contactPairs) {
      const { a, b } = pair;
      let dx = b.point.x - a.point.x, dy = b.point.y - a.point.y;
      let distance = Math.hypot(dx, dy);
      const minimum = a.radius + b.radius;
      if (distance >= minimum) continue;
      if (distance < 1e-6) { dx = 0.001; dy = 0; distance = 0.001; }
      const overlap = minimum - distance;
      const nx = dx / distance, ny = dy / distance;
      const sameBody = a.agent === b.agent;
      const shareA = sameBody ? 0.5 : impactDisplacementShare(b.body.power.offense, a.body.power.resistance);
      const shareB = sameBody ? 0.5 : impactDisplacementShare(a.body.power.offense, b.body.power.resistance);
      const headA = a.index === 0 ? 0.2 : 1;
      const headB = b.index === 0 ? 0.2 : 1;
      const weightA = shareA * headA, weightB = shareB * headB;
      const total = weightA + weightB || 1;
      const correction = overlap * 0.48;
      const moveA = correction * weightA / total;
      const moveB = correction * weightB / total;
      a.point.x -= nx * moveA; a.point.y -= ny * moveA;
      b.point.x += nx * moveB; b.point.y += ny * moveB;
      if (a.index === 0) { a.agent.x = a.point.x; a.agent.y = a.point.y; }
      if (b.index === 0) { b.agent.x = b.point.x; b.agent.y = b.point.y; }
    }
    for (let i = 1; i < body.points.length; i++) {
      const margin = body.radius * 1.2, point = body.points[i];
      point.x = Number.isFinite(width) ? clamp(point.x, margin, Math.max(margin, width - margin)) : point.x;
      point.y = Number.isFinite(height) ? clamp(point.y, margin, Math.max(margin, height - margin)) : point.y;
      // The head has its own authoritative shoreline response. Trailing
      // segments also need ground contact or long bodies can cut across water.
      if (pass === iterations - 1 && terrainAt && projectToLand) {
        const surface = terrainAt(point.x, point.y);
        if (surface?.water) {
          const land = projectToLand(point.x, point.y);
          if (land && Number.isFinite(land.x) && Number.isFinite(land.y)) {
            const amount = clamp(terrainProjection, 0, 1);
            point.x += (land.x - point.x) * amount;
            point.y += (land.y - point.y) * amount;
          }
        }
      }
    }
  }
  // Keep the stored trail coherent with collision displacement, and refresh
  // segment tangents after the constraint solve.
  for (const body of bodies) {
    const head = body.points[0];
    const dx = head.x - body.preCollX, dy = head.y - body.preCollY;
    if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4) {
      body.agent.x = head.x; body.agent.y = head.y;
      shiftSegmentTrail(body.trail, dx, dy, 0.35);
    }
    for (let i = 1; i < body.points.length; i++) {
      const previous = body.points[i - 1], point = body.points[i];
      const tx = point.x - previous.x, ty = point.y - previous.y;
      if (tx * tx + ty * ty > 1e-6) point.angle = Math.atan2(ty, tx);
    }
  }

  // Propagate collision energy as a damped travelling wave through the
  // articulated body. This is deterministic and bounded, and never changes
  // the authoritative head trajectory or the stored trail.
  for (const body of bodies) {
    const waves = body.agent.collisionWaves || [];
    for (let wi = waves.length - 1; wi >= 0; wi--) {
      const wave = waves[wi];
      wave.age += Math.max(0, Number(dt) || 0);
      const centre = wave.segment + wave.age * .24;
      const envelope = Math.exp(-wave.age / 24);
      for (let i = 1; i < body.points.length; i++) {
        const distance = (i - centre) / 1.65;
        const pulse = Math.exp(-distance * distance) * envelope * Math.sin(wave.age * .62 + wave.phase);
        const amount = clamp(wave.amplitude * pulse, -1.8, 1.8);
        body.points[i].x += wave.nx * amount;
        body.points[i].y += wave.ny * amount;
      }
      wave.amplitude *= .94;
      if (wave.age > 48 || wave.amplitude < .025) waves.splice(wi, 1);
    }
  }
  return bodies.length;
}
