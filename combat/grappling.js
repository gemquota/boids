import { createCombatCommand } from "./adapter-contract.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const key = id => String(id);
const clone = state => ({
  mounts: Object.fromEntries(Object.entries(state?.mounts || {}).map(([id, mount]) => [id, { ...mount }])),
  riders: Object.fromEntries(Object.entries(state?.riders || {}).map(([id, rider]) => [id, { ...rider }]))
});

export function createGrappleState() { return { mounts: {}, riders: {} }; }

export function startBackMount(state, attackerId, victimId, { phase = "scramble", tick = 0 } = {}) {
  if (attackerId == null || victimId == null || key(attackerId) === key(victimId)) return { state: clone(state), status: "invalid", commands: [] };
  const next = clone(state), a = key(attackerId), v = key(victimId);
  if (next.mounts[v] || next.riders[a] || next.riders[v] || next.mounts[a]) return { state: next, status: "locked", commands: [] };
  if (!["scramble", "coiling", "neckBite"].includes(phase)) return { state: next, status: "invalid", commands: [] };
  const initial = phase === "scramble" ? 0 : phase === "coiling" ? 10 : 100;
  next.mounts[v] = {
    attackerId: a, victimId: v, phase, latched: phase === "neckBite",
    latchTimer: phase === "scramble" ? 34 : 52, maxLatchTimer: phase === "scramble" ? 34 : 52,
    coilProgress: initial, biteDepth: 1, shakeProgress: 0, biteTick: 0,
    prevHeading: 0, lastTurnSign: 0, turnFlips: 0, createdAtTick: Math.max(0, Number(tick) || 0)
  };
  next.riders[a] = { victimId: v };
  return {
    state: next, status: "started",
    commands: [createCombatCommand("back-mount-start", a, v, { phase, latchTimer: next.mounts[v].latchTimer })]
  };
}

export function recordMountedVictimThrash(state, victimId, heading, { threshold = 0.04 } = {}) {
  const next = clone(state), v = key(victimId), mount = next.mounts[v];
  if (!mount || mount.phase === "scramble") return { state: next, shakeProgress: mount?.shakeProgress ?? 0, gain: 0 };
  const previous = Number.isFinite(mount.prevHeading) ? mount.prevHeading : heading;
  let delta = ((heading - previous + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  const magnitude = Math.abs(delta);
  let gain = 0;
  if (magnitude > threshold) {
    const sign = delta > 0 ? 1 : -1;
    const flip = mount.lastTurnSign && sign !== mount.lastTurnSign;
    gain = magnitude * 8.2 * (flip ? 1.85 : 1);
    if (flip) mount.turnFlips++;
    mount.lastTurnSign = sign;
    mount.shakeProgress = clamp(mount.shakeProgress + gain, 0, 100);
  }
  mount.prevHeading = heading;
  return { state: next, shakeProgress: mount.shakeProgress, gain };
}

export function struggleAgainstMount(state, victimId, { attackPower = 1, inputGain = 24, damageScale = 1 } = {}) {
  const next = clone(state), v = key(victimId), mount = next.mounts[v];
  if (!mount) return { state: next, status: "free", commands: [] };
  const gain = mount.phase === "coiling" ? inputGain : mount.phase === "neckBite" ? inputGain * 0.6875 : 100;
  mount.shakeProgress = clamp(mount.shakeProgress + gain, 0, 100);
  const damage = (mount.phase === "coiling" ? 11 : 8) * Math.max(0, attackPower) * Math.max(0, damageScale);
  const commands = [createCombatCommand("grapple-damage", v, mount.attackerId, { amount: damage, source: "mounted-struggle" })];
  if (mount.shakeProgress >= 100) {
    const released = releaseBackMount(next, victimId, true);
    return { state: released.state, status: "escaped", shakeProgress: 100, commands: [...commands, ...released.commands] };
  }
  return { state: next, status: "struggling", shakeProgress: mount.shakeProgress, commands };
}

export function advanceMountedAttack(state, attackerId, { attackPower = 1, damageScale = 1 } = {}) {
  const next = clone(state), a = key(attackerId), rider = next.riders[a];
  if (!rider) return { state: next, status: "not-mounted", commands: [] };
  const v = rider.victimId, mount = next.mounts[v];
  if (!mount || mount.attackerId !== a) {
    delete next.riders[a];
    return { state: next, status: "stale", commands: [] };
  }
  if (mount.phase === "scramble") {
    mount.phase = "coiling"; mount.latchTimer = 46; mount.maxLatchTimer = 46;
  } else if (mount.phase === "coiling") {
    mount.coilProgress = Math.min(100, mount.coilProgress + 34);
    if (mount.coilProgress >= 100) { mount.phase = "neckBite"; mount.latched = true; }
  }
  const damage = 14 * Math.max(0, attackPower) * Math.max(0, damageScale) * mount.biteDepth;
  mount.biteDepth = Math.min(1.6, mount.biteDepth + 0.08);
  mount.shakeProgress = Math.max(0, mount.shakeProgress - 8);
  mount.biteTick++;
  return {
    state: next, status: "gnawing",
    commands: [createCombatCommand("grapple-damage", a, v, { amount: damage, source: "back-mount-gnaw", phase: mount.phase, biteDepth: mount.biteDepth })]
  };
}

export function applyMountWallScrape(state, victimId, { attackPower = 1, damageScale = 1, cooldownReady = true } = {}) {
  const next = clone(state), v = key(victimId), mount = next.mounts[v];
  if (!mount || !cooldownReady) return { state: next, status: "locked", commands: [] };
  mount.shakeProgress = clamp(mount.shakeProgress + 48, 0, 100);
  const damage = 26 * Math.max(0, attackPower) * Math.max(0, damageScale);
  const commands = [createCombatCommand("grapple-damage", v, mount.attackerId, { amount: damage, source: "wall-scrape" })];
  if (mount.shakeProgress >= 100) {
    const released = releaseBackMount(next, victimId, true);
    return { state: released.state, status: "escaped", commands: [...commands, ...released.commands] };
  }
  return { state: next, status: "scraping", commands };
}

export function releaseBackMount(state, organismId, throwAway = true) {
  const next = clone(state), id = key(organismId), commands = [];
  const victimMount = next.mounts[id];
  if (victimMount) {
    delete next.mounts[id];
    delete next.riders[victimMount.attackerId];
    commands.push(createCombatCommand("back-mount-release", id, victimMount.attackerId, { throwAway: !!throwAway, launchSpeed: throwAway ? 10.5 : 0, stunFrames: throwAway ? 65 : 0 }));
  }
  const rider = next.riders[id];
  if (rider) {
    delete next.riders[id];
    const mount = next.mounts[rider.victimId];
    if (mount?.attackerId === id) delete next.mounts[rider.victimId];
    commands.push(createCombatCommand("back-mount-release", id, rider.victimId, { throwAway: false }));
  }
  return { state: next, commands };
}
