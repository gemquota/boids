// Anatomical fusion topologies. The first topology keeps both organisms distinct
// while coordinating their bodies into reversible parallel (1A) or shared-trunk (1B) composites.
import { sampleCentipedeTrail } from "./centipedes.js";
export const FUSION_TOPOLOGIES = Object.freeze(["1A-parallel", "1B-shared-trunk", "2C-hierarchical"]);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const living = organism => Boolean(organism && !organism.dead);
const massOf = organism => Math.max(0.001, Number(organism?.mass ?? organism?.baseMass ?? 1));
const radiusOf = organism => Math.max(1, Number(organism?.radius ?? organism?.phenotype?.radius ?? 2));
const affinityOf = organism => clamp(Number(organism?.traits?.fusionAffinity ?? 0.5), 0, 2);
const coordinationOf = organism => clamp(Number(organism?.traits?.coordination ?? 0.7), 0, 2);
const architectureOf = organism => clamp(Number(organism?.traits?.fusionArchitecture ?? 0.15), 0, 1);
const pairKey = (a, b) => a < b ? a + ":" + b : b + ":" + a;

function recordEvent(world, event) {
  world.fusionEvents ??= [];
  world.fusionEvents.push({ ...event, tick: Number(world.tick) || 0 });
  if (world.fusionEvents.length > 300) world.fusionEvents.splice(0, world.fusionEvents.length - 300);
}

function validateFusionPair(first, second, world, {
  minEnergy = 0.82,
  minHealth = 0.45,
  maxMassRatio = 1.8,
  minAffinity = 0.12
} = {}) {
  if (!living(first) || !living(second)) return { ok: false, reason: "organism-not-living" };
  if (first.id === second.id) return { ok: false, reason: "self-fusion" };
  if (first.fusionId != null || second.fusionId != null) return { ok: false, reason: "organism-already-fused" };
  if ((world?.fusions || []).some(fusion => fusion.state === "active" && fusion.members?.includes(first.id))) {
    return { ok: false, reason: "first-already-fused" };
  }
  if ((world?.fusions || []).some(fusion => fusion.state === "active" && fusion.members?.includes(second.id))) {
    return { ok: false, reason: "second-already-fused" };
  }
  if (first.pregnancy || second.pregnancy || first.matePartner != null || second.matePartner != null) {
    return { ok: false, reason: "reproductive-state-conflict" };
  }
  if (Number(first.age) < 900 * Number(first.traits?.maturity ?? 1)
    || Number(second.age) < 900 * Number(second.traits?.maturity ?? 1)) {
    return { ok: false, reason: "organism-not-mature" };
  }
  if (Number(first.energy) < minEnergy || Number(second.energy) < minEnergy) {
    return { ok: false, reason: "insufficient-energy" };
  }
  if (Number(first.health ?? 1) < minHealth || Number(second.health ?? 1) < minHealth) {
    return { ok: false, reason: "poor-health" };
  }
  if (affinityOf(first) < minAffinity || affinityOf(second) < minAffinity) {
    return { ok: false, reason: "insufficient-fusion-affinity" };
  }
  if ((coordinationOf(first) + coordinationOf(second)) * 0.5 < 0.2) {
    return { ok: false, reason: "insufficient-coordination" };
  }
  const ratio = massOf(first) / massOf(second);
  if (Math.max(ratio, 1 / ratio) > maxMassRatio) {
    return { ok: false, reason: "mass-mismatch" };
  }
  return { ok: true, reason: null };
}

export function canParallelFuse(first, second, world, options = {}) {
  const eligibility = validateFusionPair(first, second, world, options);
  if (!eligibility.ok) return eligibility;
  const architecture = (architectureOf(first) + architectureOf(second)) * 0.5;
  return architecture < 0.34
    ? { ok: true, reason: null }
    : { ok: false, reason: "different-fusion-architecture" };
}

export function canSharedTrunkFuse(first, second, world, options = {}) {
  const eligibility = validateFusionPair(first, second, world, options);
  if (!eligibility.ok) return eligibility;
  const architecture = (architectureOf(first) + architectureOf(second)) * 0.5;
  return architecture >= 0.34 && architecture < 0.67
    ? { ok: true, reason: null }
    : { ok: false, reason: "different-fusion-architecture" };
}

export function canHierarchicalFuse(first, second, world, options = {}) {
  const eligibility = validateFusionPair(first, second, world, options);
  if (!eligibility.ok) return eligibility;
  const architecture = (architectureOf(first) + architectureOf(second)) * 0.5;
  return architecture >= 0.67
    ? { ok: true, reason: null }
    : { ok: false, reason: "different-fusion-architecture" };
}

function canAccreteHierarchical(parent, candidate, fusion, world, options = {}) {
  if (!fusion?.members?.includes(parent?.id) || candidate?.fusionId != null) {
    return { ok: false, reason: "invalid-accretion-membership" };
  }
  const eligibility = validateFusionPair(
    { ...parent, fusionId: null },
    { ...candidate, fusionId: null },
    { ...world, fusions: [] },
    options
  );
  if (!eligibility.ok) return eligibility;
  const architecture = (architectureOf(parent) + architectureOf(candidate)) * 0.5;
  if (architecture < 0.67) return { ok: false, reason: "different-fusion-architecture" };
  return { ok: true, reason: null };
}

export function detachParallelFusion(world, fusionId, reason = "detached") {
  const fusions = world.fusions || [];
  const index = fusions.findIndex(fusion => fusion.id === fusionId && fusion.topology === "1A-parallel");
  if (index < 0) return false;
  const [fusion] = fusions.splice(index, 1);
  const byId = new Map((world.agents || []).map(agent => [agent.id, agent]));
  for (const id of fusion.members || []) {
    const member = byId.get(id);
    if (member?.fusionId === fusion.id) {
      member.fusionId = null;
      member.fusionPartner = null;
      member.fusionTopology = null;
      member.fusionRole = null;
    }
  }
  recordEvent(world, {
    type: "detached", fusionId: fusion.id, topology: fusion.topology,
    members: [...(fusion.members || [])], reason
  });
  return true;
}

export function detachSharedTrunkFusion(world, fusionId, reason = "detached") {
  const fusions = world.fusions || [];
  const index = fusions.findIndex(fusion => fusion.id === fusionId && fusion.topology === "1B-shared-trunk");
  if (index < 0) return false;
  const [fusion] = fusions.splice(index, 1);
  const byId = new Map((world.agents || []).map(agent => [agent.id, agent]));
  for (const id of fusion.members || []) {
    const member = byId.get(id);
    if (member?.fusionId === fusion.id) {
      member.fusionId = null;
      member.fusionPartner = null;
      member.fusionTopology = null;
      member.fusionRole = null;
      member.fusionRenderSegments = null;
    }
  }
  recordEvent(world, {
    type: "detached", fusionId: fusion.id, topology: fusion.topology,
    members: [...(fusion.members || [])], reason
  });
  return true;
}

function rebuildHierarchicalAnatomy(fusion) {
  fusion.anatomy = {
    nodes: fusion.members.map(id => ({
      id, organismId: id, role: id === fusion.rootId ? "root" : "branch",
      depth: id === fusion.rootId ? 0 : fusion.branches.find(edge => edge.childId === id)?.depth ?? 1
    })),
    edges: fusion.branches.map(edge => ({
      from: edge.parentId, to: edge.childId, type: "hierarchical-branch",
      depth: edge.depth, attachmentIndex: edge.attachmentIndex
    }))
  };
}

export function detachHierarchicalMember(world, fusionId, memberId, reason = "detached") {
  const fusion = (world.fusions || []).find(item => item.id === fusionId && item.topology === "2C-hierarchical");
  if (!fusion || !fusion.members.includes(memberId)) return false;
  const byId = new Map((world.agents || []).map(agent => [agent.id, agent]));
  const member = byId.get(memberId);
  const parentEdge = fusion.branches.find(edge => edge.childId === memberId);

  if (memberId === fusion.rootId) {
    const directChildren = fusion.branches
      .filter(edge => edge.parentId === memberId)
      .map(edge => edge.childId)
      .sort((a, b) => a - b);
    const newRootId = directChildren[0] ?? fusion.members.find(id => id !== memberId);
    if (newRootId == null) {
      for (const id of fusion.members) {
        const survivor = byId.get(id);
        if (survivor?.fusionId === fusion.id) {
          survivor.fusionId = null; survivor.fusionPartner = null;
          survivor.fusionTopology = null; survivor.fusionRole = null;
        }
      }
      world.fusions.splice(world.fusions.indexOf(fusion), 1);
      recordEvent(world, { type: "group-dissolved", fusionId, topology: fusion.topology, members: [memberId], reason });
      return true;
    }
    fusion.rootId = newRootId;
    fusion.branches = fusion.branches.filter(edge => edge.childId !== memberId && edge.childId !== newRootId);
    for (const edge of fusion.branches) {
      if (edge.parentId === memberId) {
        edge.parentId = newRootId;
        edge.depth = 1;
      }
    }
  } else {
    const newParentId = parentEdge?.parentId ?? fusion.rootId;
    fusion.branches = fusion.branches.filter(edge => edge.childId !== memberId);
    for (const edge of fusion.branches) {
      if (edge.parentId === memberId) {
        edge.parentId = newParentId;
        edge.depth = parentEdge?.depth ?? 1;
      }
    }
  }

  fusion.members = fusion.members.filter(id => id !== memberId);
  if (member?.fusionId === fusion.id) {
    member.fusionId = null;
    member.fusionPartner = null;
    member.fusionTopology = null;
    member.fusionRole = null;
  }

  if (fusion.members.length < 2) {
    for (const id of fusion.members) {
      const survivor = byId.get(id);
      if (survivor?.fusionId === fusion.id) {
        survivor.fusionId = null; survivor.fusionPartner = null;
        survivor.fusionTopology = null; survivor.fusionRole = null;
      }
    }
    world.fusions.splice(world.fusions.indexOf(fusion), 1);
    recordEvent(world, { type: "group-dissolved", fusionId, topology: fusion.topology, members: [...fusion.members, memberId], reason });
    return true;
  }

  rebuildHierarchicalAnatomy(fusion);
  for (const id of fusion.members) {
    const organism = byId.get(id);
    if (!organism) continue;
    organism.fusionId = fusion.id;
    organism.fusionTopology = fusion.topology;
    organism.fusionRole = id === fusion.rootId ? "root" : "branch";
    organism.fusionPartner = fusion.branches.find(edge => edge.childId === id)?.parentId ?? null;
  }
  recordEvent(world, {
    type: "member-detached", fusionId, topology: fusion.topology,
    memberId, newRootId: fusion.rootId, members: [...fusion.members], reason
  });
  return true;
}

function translateBody(agent, dx, dy) {
  for (const key of ["segmentTrail", "trail", "bodySegments"]) {
    const points = agent[key];
    if (Array.isArray(points)) {
      for (const point of points) {
        point.x += dx;
        point.y += dy;
      }
    }
  }
}

function formParallelFusion(world, first, second, contact) {
  world.fusions ??= [];
  world.nextFusionId ??= 1;
  const leader = first.id < second.id ? first : second;
  const follower = leader === first ? second : first;
  const fusion = {
    id: world.nextFusionId++,
    topology: "1A-parallel",
    members: [leader.id, follower.id],
    leaderId: leader.id,
    followerId: follower.id,
    side: ((leader.id + follower.id) % 2) ? 1 : -1,
    anatomy: {
      nodes: [
        { organismId: leader.id, segmentOwnerId: leader.id, axis: "longitudinal", lateralOffset: 0 },
        { organismId: follower.id, segmentOwnerId: follower.id, axis: "longitudinal", lateralOffset: ((leader.id + follower.id) % 2) ? 1 : -1 }
      ],
      edges: [
        { from: leader.id, to: follower.id, type: "parallel-lateral-bridge", side: ((leader.id + follower.id) % 2) ? 1 : -1 }
      ]
    },
    resourceMode: "independent",
    segmentOwnership: "individual",
    state: "active",
    formedAt: Number(world.tick) || 0,
    age: 0,
    contactTicks: contact.ticks,
    strain: 0
  };
  world.fusions.push(fusion);
  leader.fusionId = follower.fusionId = fusion.id;
  leader.fusionPartner = follower.id;
  follower.fusionPartner = leader.id;
  leader.fusionTopology = follower.fusionTopology = fusion.topology;
  leader.fusionRole = "leader";
  follower.fusionRole = "follower";
  recordEvent(world, {
    type: "formed", fusionId: fusion.id, topology: fusion.topology,
    members: [...fusion.members]
  });
  return fusion;
}

// Sustained, aligned contact forms a side-by-side composite. The leader and follower
// remain independent organisms with separate genomes, energy, health and body segments.
export function updateParallelFusion(world, dt = 1, {
  contactTicks = 180,
  contactDistance = 16,
  maxHeadingDifference = 0.62,
  maxSpeedRatio = 2.1,
  maxActiveFusions = 120
} = {}) {
  const step = Math.max(0, Number(dt) || 0);
  world.fusions ??= [];
  world.fusionContacts1A ??= {};
  const byId = new Map((world.agents || []).map(agent => [agent.id, agent]));
  let formed = 0, detached = 0, coordinated = 0;

  // Maintain existing composites before considering new contacts.
  for (const fusion of [...world.fusions]) {
    if (fusion.topology === "1B-shared-trunk" && fusion.state === "active") {
      const leader = byId.get(fusion.leaderId), follower = byId.get(fusion.followerId);
      const junction = leader?.bodySegments?.[1];
      if (!living(leader) || !living(follower) || !junction) continue;
      context.save();
      context.strokeStyle = "rgba(113, 231, 196, 0.68)";
      context.lineWidth = 1.8;
      context.beginPath();
      context.moveTo(follower.x, follower.y);
      context.lineTo(junction.x, junction.y);
      context.stroke();
      context.restore();
      continue;
    }
    if (fusion.topology !== "1A-parallel" || fusion.state !== "active") continue;
    const leader = byId.get(fusion.leaderId), follower = byId.get(fusion.followerId);
    if (!living(leader) || !living(follower)) {
      detachParallelFusion(world, fusion.id, "member-unavailable");
      detached++;
      continue;
    }
    if (leader.energy < 0.22 || follower.energy < 0.22
      || leader.health < 0.22 || follower.health < 0.22) {
      detachParallelFusion(world, fusion.id, "member-condition");
      detached++;
      continue;
    }

    fusion.age += step;
    const heading = Math.atan2(leader.vy || 0, leader.vx || 1);
    const sideX = -Math.sin(heading), sideY = Math.cos(heading);
    const gap = (radiusOf(leader) + radiusOf(follower)) * 0.82 + 1.5;
    const margin = radiusOf(follower) * 1.5;
    const rawX = leader.x + sideX * gap * fusion.side;
    const rawY = leader.y + sideY * gap * fusion.side;
    const targetX = Number.isFinite(world.width) ? clamp(rawX, margin, Math.max(margin, world.width - margin)) : rawX;
    const targetY = Number.isFinite(world.height) ? clamp(rawY, margin, Math.max(margin, world.height - margin)) : rawY;
    const dx = targetX - follower.x, dy = targetY - follower.y;
    translateBody(follower, dx, dy);
    follower.x = targetX;
    follower.y = targetY;
    follower.vx = leader.vx;
    follower.vy = leader.vy;

    // Each member pays its own coordination cost; no pooled or duplicated energy.
    const cost = 0.000018 * step / Math.max(0.35, coordinationOf(leader) + coordinationOf(follower));
    leader.energy = Math.max(0, leader.energy - cost);
    follower.energy = Math.max(0, follower.energy - cost);
    leader.fusionPartner = follower.id;
    follower.fusionPartner = leader.id;
    coordinated++;
  }

  const activeMembers = new Set();
  for (const fusion of world.fusions) {
    if (fusion.topology === "1A-parallel" && fusion.state === "active") {
      for (const id of fusion.members || []) activeMembers.add(id);
    }
  }
  if (world.fusions.filter(fusion => fusion.topology === "1A-parallel" && fusion.state === "active").length >= maxActiveFusions) {
    return { active: activeMembers.size / 2, formed, detached, coordinated };
  }

  // A small spatial grid bounds pair discovery without changing candidate order.
  const cellSize = Math.max(24, contactDistance * 2), grid = new Map(), order = new Map();
  const livingAgents = (world.agents || []).filter(agent => living(agent) && !activeMembers.has(agent.id));
  for (let index = 0; index < livingAgents.length; index++) {
    const agent = livingAgents[index], key = Math.floor(agent.x / cellSize) + ":" + Math.floor(agent.y / cellSize);
    order.set(agent.id, index);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(agent);
  }

  const seen = new Set();
  for (const first of livingAgents) {
    const gx = Math.floor(first.x / cellSize), gy = Math.floor(first.y / cellSize), nearby = [];
    for (let y = gy - 1; y <= gy + 1; y++) {
      for (let x = gx - 1; x <= gx + 1; x++) {
        for (const candidate of grid.get(x + ":" + y) || []) nearby.push(candidate);
      }
    }
    nearby.sort((a, b) => order.get(a.id) - order.get(b.id));
    for (const second of nearby) {
      if (second.id <= first.id || activeMembers.has(second.id)) continue;
      const eligibility = canParallelFuse(first, second, world);
      if (!eligibility.ok) continue;
      const distance = Math.hypot(second.x - first.x, second.y - first.y);
      const reach = Math.max(contactDistance, radiusOf(first) + radiusOf(second) + 7);
      if (distance > reach) continue;

      const headingA = Math.atan2(first.vy || 0, first.vx || 1);
      const headingB = Math.atan2(second.vy || 0, second.vx || 1);
      const headingDifference = Math.abs(Math.atan2(Math.sin(headingA - headingB), Math.cos(headingA - headingB)));
      if (headingDifference > maxHeadingDifference) continue;
      const speedA = Math.max(0.08, Math.hypot(first.vx || 0, first.vy || 0));
      const speedB = Math.max(0.08, Math.hypot(second.vx || 0, second.vy || 0));
      if (Math.max(speedA, speedB) / Math.min(speedA, speedB) > maxSpeedRatio) continue;

      const key = pairKey(first.id, second.id);
      seen.add(key);
      const contact = world.fusionContacts1A[key] || (world.fusionContacts1A[key] = {
        firstId: first.id, secondId: second.id, ticks: 0
      });
      contact.ticks += step;
      const affinity = (affinityOf(first) + affinityOf(second)) * 0.5;
      const required = Math.max(60, contactTicks / Math.max(0.25, affinity));
      if (contact.ticks >= required) {
        formParallelFusion(world, first, second, contact);
        activeMembers.add(first.id);
        activeMembers.add(second.id);
        delete world.fusionContacts1A[key];
        formed++;
        if (formed + world.fusions.filter(fusion => fusion.topology === "1A-parallel" && fusion.state === "active").length >= maxActiveFusions) break;
      }
    }
    if (formed + world.fusions.filter(fusion => fusion.topology === "1A-parallel" && fusion.state === "active").length >= maxActiveFusions) break;
  }

  for (const [key, contact] of Object.entries(world.fusionContacts1A)) {
    if (seen.has(key)) continue;
    contact.ticks = Math.max(0, contact.ticks - step * 2);
    if (contact.ticks <= 0) delete world.fusionContacts1A[key];
  }

  return {
    active: world.fusions.filter(fusion => fusion.topology === "1A-parallel" && fusion.state === "active").length,
    formed, detached, coordinated
  };
}

function formSharedTrunkFusion(world, first, second, contact) {
  world.fusions ??= [];
  world.nextFusionId ??= 1;
  const leader = first.id < second.id ? first : second;
  const follower = leader === first ? second : first;
  const side = ((leader.id + follower.id) % 2) ? 1 : -1;
  const segmentCount = Math.max(2, Math.min(64, Math.round(((leader.segments || 1) + (follower.segments || 1)) * 0.5)));
  const trunkNodeId = "trunk:" + world.nextFusionId;
  const fusion = {
    id: world.nextFusionId++,
    topology: "1B-shared-trunk",
    members: [leader.id, follower.id],
    leaderId: leader.id,
    followerId: follower.id,
    side,
    state: "active",
    formedAt: Number(world.tick) || 0,
    age: 0,
    contactTicks: contact.ticks,
    strain: 0,
    anatomy: {
      nodes: [
        { id: leader.id, organismId: leader.id, role: "original-head" },
        { id: follower.id, organismId: follower.id, role: "original-head" },
        { id: trunkNodeId, role: "shared-trunk", segmentOwnerIds: [leader.id, follower.id] }
      ],
      edges: [
        { from: leader.id, to: trunkNodeId, type: "head-to-shared-trunk" },
        { from: follower.id, to: trunkNodeId, type: "head-to-shared-trunk" }
      ]
    },
    resourceMode: "independent",
    segmentOwnership: "single-owner-per-shared-segment",
    sharedTrunk: {
      nodeId: trunkNodeId,
      ownerId: trunkNodeId,
      ownerType: "fusion-component",
      segmentCount,
      points: [],
      segmentOwners: Array.from({ length: segmentCount - 1 }, (_, index) => index % 2 ? follower.id : leader.id)
    }
  };
  world.fusions.push(fusion);
  leader.fusionId = follower.fusionId = fusion.id;
  leader.fusionPartner = follower.id;
  follower.fusionPartner = leader.id;
  leader.fusionTopology = follower.fusionTopology = fusion.topology;
  leader.fusionRole = "trunk-owner";
  follower.fusionRole = "secondary-head";
  leader.fusionRenderSegments = segmentCount;
  follower.fusionRenderSegments = 1;
  recordEvent(world, {
    type: "formed", fusionId: fusion.id, topology: fusion.topology,
    members: [...fusion.members]
  });
  return fusion;
}

// 1B keeps both original heads but resolves the posterior anatomy into one shared,
// single-owner trunk. The trunk's segment provenance alternates between the members.
export function updateSharedTrunkFusion(world, dt = 1, {
  contactTicks = 180,
  contactDistance = 16,
  maxHeadingDifference = 0.52,
  maxSpeedRatio = 1.8,
  maxActiveFusions = 120
} = {}) {
  const step = Math.max(0, Number(dt) || 0);
  world.fusions ??= [];
  world.fusionContacts1B ??= {};
  const byId = new Map((world.agents || []).map(agent => [agent.id, agent]));
  let formed = 0, detached = 0, coordinated = 0;

  for (const fusion of [...world.fusions]) {
    if (fusion.topology !== "1B-shared-trunk" || fusion.state !== "active") continue;
    const leader = byId.get(fusion.leaderId), follower = byId.get(fusion.followerId);
    if (!living(leader) || !living(follower)) {
      detachSharedTrunkFusion(world, fusion.id, "member-unavailable");
      detached++;
      continue;
    }
    if (leader.energy < 0.22 || follower.energy < 0.22
      || leader.health < 0.22 || follower.health < 0.22) {
      detachSharedTrunkFusion(world, fusion.id, "member-condition");
      detached++;
      continue;
    }

    fusion.age += step;
    const heading = Math.atan2(leader.vy || 0, leader.vx || 1);
    const sideX = -Math.sin(heading), sideY = Math.cos(heading);
    const centerX = (leader.x + follower.x) * 0.5;
    const centerY = (leader.y + follower.y) * 0.5;
    const gap = (radiusOf(leader) + radiusOf(follower)) * 0.68 + 1.2;
    const margin = Math.max(radiusOf(leader), radiusOf(follower)) * 1.5;
    const targets = [
      { agent: leader, x: centerX + sideX * gap * 0.5 * fusion.side, y: centerY + sideY * gap * 0.5 * fusion.side },
      { agent: follower, x: centerX - sideX * gap * 0.5 * fusion.side, y: centerY - sideY * gap * 0.5 * fusion.side }
    ];
    for (const target of targets) {
      const x = Number.isFinite(world.width) ? clamp(target.x, margin, Math.max(margin, world.width - margin)) : target.x;
      const y = Number.isFinite(world.height) ? clamp(target.y, margin, Math.max(margin, world.height - margin)) : target.y;
      const dx = x - target.agent.x, dy = y - target.agent.y;
      translateBody(target.agent, dx, dy);
      target.agent.x = x;
      target.agent.y = y;
      target.agent.vx = leader.vx;
      target.agent.vy = leader.vy;
    }
    const cost = 0.000024 * step / Math.max(0.35, coordinationOf(leader) + coordinationOf(follower));
    leader.energy = Math.max(0, leader.energy - cost);
    follower.energy = Math.max(0, follower.energy - cost);
    leader.fusionRenderSegments = fusion.sharedTrunk.segmentCount;
    follower.fusionRenderSegments = 1;
    coordinated++;
  }

  const activeMembers = new Set();
  for (const fusion of world.fusions) {
    if (fusion.state === "active") for (const id of fusion.members || []) activeMembers.add(id);
  }
  const activeCount = world.fusions.filter(fusion => fusion.topology === "1B-shared-trunk" && fusion.state === "active").length;
  if (activeCount >= maxActiveFusions) return { active: activeCount, formed, detached, coordinated };

  const cellSize = Math.max(24, contactDistance * 2), grid = new Map(), order = new Map();
  const livingAgents = (world.agents || []).filter(agent => living(agent) && !activeMembers.has(agent.id));
  for (let index = 0; index < livingAgents.length; index++) {
    const agent = livingAgents[index], key = Math.floor(agent.x / cellSize) + ":" + Math.floor(agent.y / cellSize);
    order.set(agent.id, index);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(agent);
  }

  const seen = new Set();
  for (const first of livingAgents) {
    const gx = Math.floor(first.x / cellSize), gy = Math.floor(first.y / cellSize), nearby = [];
    for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) {
      for (const candidate of grid.get(x + ":" + y) || []) nearby.push(candidate);
    }
    nearby.sort((a, b) => order.get(a.id) - order.get(b.id));
    for (const second of nearby) {
      if (second.id <= first.id || activeMembers.has(second.id)) continue;
      if (!canSharedTrunkFuse(first, second, world).ok) continue;
      const distance = Math.hypot(second.x - first.x, second.y - first.y);
      const reach = Math.max(contactDistance, radiusOf(first) + radiusOf(second) + 7);
      if (distance > reach) continue;
      const headingA = Math.atan2(first.vy || 0, first.vx || 1);
      const headingB = Math.atan2(second.vy || 0, second.vx || 1);
      const headingDifference = Math.abs(Math.atan2(Math.sin(headingA - headingB), Math.cos(headingA - headingB)));
      if (headingDifference > maxHeadingDifference) continue;
      const speedA = Math.max(0.08, Math.hypot(first.vx || 0, first.vy || 0));
      const speedB = Math.max(0.08, Math.hypot(second.vx || 0, second.vy || 0));
      if (Math.max(speedA, speedB) / Math.min(speedA, speedB) > maxSpeedRatio) continue;

      const key = pairKey(first.id, second.id);
      seen.add(key);
      const contact = world.fusionContacts1B[key] || (world.fusionContacts1B[key] = {
        firstId: first.id, secondId: second.id, ticks: 0
      });
      contact.ticks += step;
      const affinity = (affinityOf(first) + affinityOf(second)) * 0.5;
      const required = Math.max(60, contactTicks / Math.max(0.25, affinity));
      if (contact.ticks >= required) {
        formSharedTrunkFusion(world, first, second, contact);
        activeMembers.add(first.id);
        activeMembers.add(second.id);
        delete world.fusionContacts1B[key];
        formed++;
        if (formed + activeCount >= maxActiveFusions) break;
      }
    }
    if (formed + activeCount >= maxActiveFusions) break;
  }

  for (const [key, contact] of Object.entries(world.fusionContacts1B)) {
    if (seen.has(key)) continue;
    contact.ticks = Math.max(0, contact.ticks - step * 2);
    if (contact.ticks <= 0) delete world.fusionContacts1B[key];
  }

  return {
    active: world.fusions.filter(fusion => fusion.topology === "1B-shared-trunk" && fusion.state === "active").length,
    formed, detached, coordinated
  };
}

export function updateSharedTrunkGeometry(world) {
  const byId = new Map((world.agents || []).map(agent => [agent.id, agent]));
  let updated = 0;
  for (const fusion of world.fusions || []) {
    if (fusion.topology !== "1B-shared-trunk" || fusion.state !== "active") continue;
    const leader = byId.get(fusion.leaderId), follower = byId.get(fusion.followerId);
    if (!living(leader) || !living(follower)) continue;
    const count = Math.max(2, Math.min(64, Math.round(((leader.segments || 1) + (follower.segments || 1)) * 0.5)));
    const spacing = Math.max(2, ((radiusOf(leader) + radiusOf(follower)) * 0.5) * 0.56);
    const heading = Math.atan2(leader.vy || 0, leader.vx || 1);
    const points = [{ x: leader.x, y: leader.y, angle: heading, ownerId: leader.id }];
    for (let index = 1; index < count; index++) {
      const a = sampleCentipedeTrail(leader.segmentTrail?.length ? leader.segmentTrail : [{ x: leader.x, y: leader.y }], index * spacing);
      const b = sampleCentipedeTrail(follower.segmentTrail?.length ? follower.segmentTrail : [{ x: follower.x, y: follower.y }], index * spacing);
      const x = (a.x + b.x) * 0.5, y = (a.y + b.y) * 0.5;
      const previous = points[points.length - 1];
      points.push({
        x, y, angle: Math.atan2(y - previous.y, x - previous.x),
        ownerId: index % 2 ? leader.id : follower.id
      });
    }
    fusion.sharedTrunk.segmentCount = points.length;
    fusion.sharedTrunk.points = points.slice(1);
    fusion.sharedTrunk.segmentOwners = points.slice(1).map(point => point.ownerId);
    leader.bodySegments = points;
    follower.bodySegments = [{ x: follower.x, y: follower.y, angle: heading }];
    leader.fusionRenderSegments = points.length;
    follower.fusionRenderSegments = 1;
    updated++;
  }
  return { updated };
}

export function drawParallelFusionLinks(context, world) {
  const byId = new Map((world.agents || []).map(agent => [agent.id, agent]));
  for (const fusion of world.fusions || []) {
    if (fusion.topology !== "1A-parallel" || fusion.state !== "active") continue;
    const first = byId.get(fusion.leaderId), second = byId.get(fusion.followerId);
    if (!living(first) || !living(second)) continue;
    const a = first.bodySegments || [], b = second.bodySegments || [];
    const count = Math.min(a.length, b.length);
    if (!count) continue;
    context.save();
    context.strokeStyle = "rgba(113, 231, 196, 0.42)";
    context.fillStyle = "rgba(113, 231, 196, 0.22)";
    context.lineWidth = 1.1;
    for (let index = 0; index < count; index += 2) {
      context.beginPath();
      context.moveTo(a[index].x, a[index].y);
      context.lineTo(b[index].x, b[index].y);
      context.stroke();
      if (index > 0 && index % 4 === 0) {
        context.beginPath();
        context.arc((a[index].x + b[index].x) * 0.5, (a[index].y + b[index].y) * 0.5, 1.35, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();
  }
}

export function parallelFusionSummary(world) {
  const active = (world.fusions || []).filter(fusion => fusion.topology === "1A-parallel" && fusion.state === "active");
  return {
    active: active.length,
    members: active.reduce((sum, fusion) => sum + (fusion.members?.length || 0), 0),
    contacts: Object.keys(world.fusionContacts1A || {}).length
  };
}
