import {
  createCombatState, advanceCombatState,
  requestPrimaryAttack, requestParry, requestDash, registerCombatHit
} from "./engine.js";
import { applyCombatCommands, createCombatHostState } from "./host-adapter.js";
import { createVaultCommand } from "./vault.js";
import { createTailHookCommand } from "./tail-hook.js";
import { createSpecialAttackCommand } from "./special-attacks.js";
import {
  createGrappleState, startBackMount, struggleAgainstMount, advanceMountedAttack, releaseBackMount,
  recordMountedVictimThrash, applyMountWallScrape,
  startMutualRoll, wrenchMutualRoll, startJawLatch, wrenchJawLatch,
  resolveGrappleDash
} from "./grappling.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const key = value => String(value);

function targetFor(world, actor, range = Infinity) {
  if (actor.lockedTargetId != null) {
    const locked = world.agents.find(candidate => key(candidate.id) === key(actor.lockedTargetId));
    if (!locked || locked === actor || locked.dead || locked.kind !== "centipede") {
      actor.lockedTargetId = null;
    } else {
      return Math.hypot(locked.x - actor.x, locked.y - actor.y) <= range ? locked : null;
    }
  }
  return world.agents
    .filter(candidate => candidate !== actor && !candidate.dead && candidate.kind === "centipede")
    .map(candidate => ({ candidate, distance: Math.hypot(candidate.x - actor.x, candidate.y - actor.y) }))
    .filter(item => item.distance <= range)
    .sort((a, b) => a.distance - b.distance)[0]?.candidate ?? null;
}

function liveGrappleState(world) {
  const state = createGrappleState();
  for (const actor of world.agents) {
    const id = key(actor.id);
    if (actor.combatMount) {
      const mount = actor.combatMount;
      state.mounts[id] = {
        attackerId: key(mount.riderId), victimId: id,
        phase: mount.phase || "scramble", latched: mount.phase === "neckBite",
        latchTimer: mount.latchTimer || 0, maxLatchTimer: mount.latchTimer || 0,
        coilProgress: mount.coilProgress || 0, biteDepth: mount.biteDepth || 1,
        shakeProgress: mount.shakeProgress || 0, biteTick: mount.biteTick || 0,
        prevHeading: actor.heading || 0, lastTurnSign: 0, turnFlips: 0
      };
    }
    if (actor.combatRiding) state.riders[id] = { victimId: key(actor.combatRiding.victimId) };
    if (actor.combatRoll) state.rolls[id] = {
      partnerId: key(actor.combatRoll.partnerId), timer: actor.combatRoll.duration || 0,
      maxTimer: actor.combatRoll.duration || 0, rollAngle: 0, rollDirX: 1, rollDirY: 0,
      isInitiator: String(actor.id) < String(actor.combatRoll.partnerId),
      leverage: actor.combatRoll.leverage || 50
    };
    if (actor.combatJawLatch) state.jawLatches[id] = {
      targetId: key(actor.combatJawLatch.partnerId), partnerId: key(actor.combatJawLatch.partnerId),
      initiator: String(actor.id) < String(actor.combatJawLatch.partnerId),
      leverage: actor.combatJawLatch.leverage || 50
    };
  }
  return state;
}

function applyGrappleResult(world, result, actor, action) {
  if (!result || !result.commands?.length) return { status: result?.status || "locked", command: null };
  if (result.status === "reversal-mount") {
    const target = world.agents.find(item => key(item.id) === key(result.commands[0]?.targetId));
    if (actor.combatRoll) delete actor.combatRoll;
    if (target?.combatRoll) delete target.combatRoll;
    if (actor.combatJawLatch) delete actor.combatJawLatch;
    if (target?.combatJawLatch) delete target.combatJawLatch;
    actor.grappling = null;
    if (target) target.grappledBy = null;
  }
  const commands = result.commands.map((command, index) => ({
    ...command,
    id: `player-grapple:${actor.id}:${Math.floor(world.tick || 0)}:${action}:${index}:${(world.playerCombatSequence = (world.playerCombatSequence || 0) + 1)}`
  }));
  const applied = applyCombatCommands(world, commands, world.combatHostState);
  const failed = applied.results.find(item => item.status !== "applied");
  return { status: failed?.status || result.status, commands, applied: applied.results, state: result.state };
}

function syncFlags(state, actor) {
  state.flags = {
    ...state.flags,
    dead: !!actor.dead,
    mounted: !!actor.combatRiding,
    grappled: !!actor.grappledBy,
    airborne: !!actor.airborne,
    burrowed: !!actor.burrowed
  };
  state.timers.stun = Math.max(state.timers.stun || 0, actor.combatStun || 0);
  return state;
}

/** Issue one player action against the real Boids organism state. */
export function issuePlayerCombatAction(world, actorId, action, options = {}) {
  if (!world || !Array.isArray(world.agents)) throw new TypeError("A Boids world is required");
  const actor = world.agents.find(agent => key(agent.id) === key(actorId));
  if (!actor || actor.dead || actor.kind !== "centipede") return { status: "invalid-actor", command: null };
  world.playerCombatStates ||= {};
  world.combatHostState ||= createCombatHostState();
  let state = createCombatState(world.playerCombatStates[key(actor.id)] || {});
  syncFlags(state, actor);
  const targetRange = action === "parry" ? Infinity : action === "dash" || action === "vault" ? 140 :
    action === "hook" ? 28 : action === "grapple" ? 14 : 58;
  const target = targetFor(world, actor, targetRange);
  if (actor.lockedTargetId != null && !target) return { status: "target-out-of-range", command: null };
  let result;
  if (action === "primary") result = requestPrimaryAttack(state, actor.id, target?.id ?? null, options);
  else if (action === "parry") result = requestParry(state, actor.id, target?.id ?? null);
  else if (action === "dash") result = requestDash(state, actor.id, target?.id ?? null);
  else if (action === "vault") {
    const heading = Number.isFinite(actor.heading) ? actor.heading : Math.atan2(Number(actor.vy) || 0, Number(actor.vx) || 0);
    const command = createVaultCommand(actor, {
      targetX: actor.x + Math.cos(heading) * 38,
      targetY: actor.y + Math.sin(heading) * 38,
      tick: world.tick, launchSpeed: 1.8, verticalSpeed: 2.5, range: 48
    });
    if (!command) return { status: "locked", command: null };
    const applied = applyCombatCommands(world, [command], world.combatHostState).results[0];
    return { status: applied?.status === "applied" ? "fired" : applied?.status || "rejected", command, applied };
  } else if (action === "hook") {
    if (!target) return { status: "no-target", command: null };
    const damage = Math.max(.1, (actor.traits?.attack || 1) * (actor.traits?.damage || .4) * .55);
    const command = createTailHookCommand({
      attacker: actor, target, damage, tick: world.tick,
      reach: Math.max(4, (actor.radius || 3) + (target.radius || 3) * .72), threshold: .1
    });
    if (!command) return { status: "no-tail-contact", command: null };
    command.id = `player-hook:${actor.id}:${Math.floor(world.tick)}:${target.id}`;
    const applied = applyCombatCommands(world, [command], world.combatHostState).results[0];
    return { status: applied?.status === "applied" ? "fired" : applied?.status || "rejected", command, applied };
  } else if (action === "special") {
    if (!target) return { status: "no-target", command: null };
    const command = createSpecialAttackCommand(actor, target, { tick: world.tick });
    if (!command) return { status: "no-special-attack", command: null };
    const applied = applyCombatCommands(world, [command], world.combatHostState).results[0];
    return { status: applied?.status === "applied" ? "fired" : applied?.status || "rejected", command, applied };
  } else if (action === "grapple") {
    if (!target || (actor.segments || 1) < 3 ||
        (actor.traits?.aggression || 0) < .55 || (actor.traits?.carnivory || 0) < .2) {
      return { status: "locked", command: null };
    }
    const distance = Math.hypot(target.x - actor.x, target.y - actor.y);
    if (distance > (actor.radius || 3) + (target.radius || 3) + 5) return { status: "out-of-range", command: null };
    const grapple = startBackMount(createGrappleState(), actor.id, target.id, { phase: "scramble", tick: world.tick });
    if (grapple.status !== "started") return { status: grapple.status, command: null };
    const command = { ...grapple.commands[0], id: `player-grapple:${actor.id}:${Math.floor(world.tick)}:${target.id}` };
    const applied = applyCombatCommands(world, [command], world.combatHostState).results[0];
    return { status: applied?.status === "applied" ? "fired" : applied?.status || "rejected", command, applied };
  } else if (action === "roll" || action === "jaw") {
    if (!target || Math.hypot(target.x - actor.x, target.y - actor.y) >
        (actor.radius || 3) + (target.radius || 3) + 8) return { status: "out-of-range", command: null };
    const grappleState = liveGrappleState(world);
    const result = action === "roll"
      ? startMutualRoll(grappleState, actor.id, target.id, { leverage: options.leverage ?? 55, direction: { x: Math.cos(actor.heading || 0), y: Math.sin(actor.heading || 0) } })
      : startJawLatch(grappleState, actor.id, target.id, options.leverage ?? 55);
    return applyGrappleResult(world, result, actor, action);
  } else if (action === "struggle" || action === "wrench") {
    const grappleState = liveGrappleState(world);
    let result;
    if (grappleState.mounts[key(actor.id)]) {
      result = struggleAgainstMount(grappleState, actor.id, { attackPower: actor.traits?.attack || 1, inputGain: options.inputGain ?? 34, damageScale: 0.01 });
    } else if (grappleState.rolls[key(actor.id)]) {
      result = wrenchMutualRoll(grappleState, actor.id, { attackPower: actor.traits?.attack || 1, damageScale: 0.01 });
    } else if (grappleState.jawLatches[key(actor.id)]) {
      result = wrenchJawLatch(grappleState, actor.id, { attackPower: actor.traits?.attack || 1, damageScale: 0.01 });
    } else return { status: "not-grappled", command: null };
    return applyGrappleResult(world, result, actor, action);
  } else if (action === "grapple-dash") {
    const grappleState = liveGrappleState(world);
    const kind = grappleState.jawLatches[key(actor.id)] ? "jaw" : "roll";
    const result = resolveGrappleDash(grappleState, actor.id, {
      heading: Number.isFinite(actor.heading) ? actor.heading : 0,
      attackPower: actor.traits?.attack || 1, damageScale: 0.01, kind
    });
    return applyGrappleResult(world, result, actor, action);
  } else return { status: "unsupported-action", command: null };
  world.playerCombatStates[key(actor.id)] = result.state;
  if (!result.command) return { status: result.status, command: null, state: result.state };
  result.command.id = `player:${actor.id}:${Math.floor(result.state.tick)}:${action}:${(world.playerCombatSequence = (world.playerCombatSequence || 0) + 1)}`;
  const applied = applyCombatCommands(world, [result.command], world.combatHostState).results[0];
  if (action === "primary" && applied?.hit?.damage > 0) {
    result.state = registerCombatHit(result.state, result.state.attack?.variant || "primary", !!result.state.attack?.finisher);
    world.playerCombatStates[key(actor.id)] = result.state;
  }
  return { status: applied?.status === "applied" ? result.status : applied?.status || "rejected", command: result.command, applied, state: result.state };
}

/** Advance player windows and autonomous clinch phases on the simulation clock. */
export function advancePlayerCombat(world, dt = 1) {
  if (!world?.agents) return 0;
  let advanced = 0;
  for (const actor of world.agents) {
    const state = world.playerCombatStates?.[key(actor.id)];
    if (state) {
      let next = advanceCombatState(state, dt);
      syncFlags(next, actor);
      const buffered = next.bufferedAction;
      if (buffered && next.timers.attack <= 0 && next.cooldowns.primary <= 0 &&
          !next.flags.dead && !next.flags.mounted && !next.flags.grappled && !next.flags.airborne && next.timers.stun <= 0) {
        const target = buffered.targetId == null ? targetFor(world, actor) :
          world.agents.find(item => key(item.id) === key(buffered.targetId) && !item.dead && item.kind === "centipede");
        const fired = requestPrimaryAttack(next, actor.id, target?.id ?? buffered.targetId ?? null,
          { chargeLevel: buffered.chargeLevel, allowQueue: false });
        next = fired.state;
        if (fired.command) {
          fired.command.id = `buffered-primary:${actor.id}:${Math.floor(world.tick || 0)}`;
          const applied = applyCombatCommands(world, [fired.command], world.combatHostState).results[0];
          if (applied?.hit?.damage > 0) next = registerCombatHit(next, next.attack?.variant || "primary", !!next.attack?.finisher);
        }
      }
      world.playerCombatStates[key(actor.id)] = next;
      advanced++;
    }
    actor.aiClinchThink = Math.max(0, (actor.aiClinchThink || 0) - dt);
    if (actor.attackAnim) {
      actor.attackAnim.remaining = Math.max(0, (actor.attackAnim.remaining || 0) - dt);
      actor.attackAnim.active = actor.attackAnim.remaining > 0;
      if (!actor.attackAnim.active) actor.attackAnim = null;
    }
  }

  // A mount now progresses without requiring the player to hammer GRAPPLE.
  // Only the rider advances the paired state, preventing duplicate damage.
  if (!world.liveGrapples) {
  for (const rider of world.agents) {
    const mount = rider.combatRiding && world.agents.find(a => key(a.id) === key(rider.combatRiding.victimId));
    if (!mount || mount.dead || mount.combatMount?.riderId == null) continue;
    mount.combatMount.latchTimer = Math.max(0, (mount.combatMount.latchTimer || 0) - dt);
    // Real heading reversals build escape progress; repeated turns are more
    // effective than a single smooth arc, matching the arena thrash mechanic.
    const thrashState = liveGrappleState(world);
    const mountRecord = thrashState.mounts[key(mount.id)];
    if (mountRecord) {
      mountRecord.prevHeading = Number.isFinite(mount.combatMount.prevHeading)
        ? mount.combatMount.prevHeading : (Number.isFinite(mount.heading) ? mount.heading : 0);
      const thrash = recordMountedVictimThrash(thrashState, mount.id,
        Number.isFinite(mount.heading) ? mount.heading : 0);
      const nextMount = thrash.state.mounts[key(mount.id)];
      if (nextMount) {
        mount.combatMount.prevHeading = nextMount.prevHeading;
        mount.combatMount.shakeProgress = nextMount.shakeProgress;
        mount.combatMount.turnFlips = nextMount.turnFlips;
      }
      if (thrash.shakeProgress >= 100) {
        const released = releaseBackMount(thrash.state, mount.id, true);
        applyGrappleResult(world, { ...released, status: "escaped" }, mount, "mounted-thrash");
        continue;
      }
    }
    // A mounted victim can scrape the rider against the arena boundary.
    mount.mountWallScrapeCooldown = Math.max(0, (mount.mountWallScrapeCooldown || 0) - dt);
    const edge = Math.min(mount.x, mount.y, world.width - mount.x, world.height - mount.y);
    if (edge < Math.max(5, (mount.radius || 3) * 1.5) && mount.mountWallScrapeCooldown <= 0) {
      const scrapeState = liveGrappleState(world);
      const scrape = applyMountWallScrape(scrapeState, mount.id, {
        attackPower: mount.traits?.attack || 1, damageScale: 0.001, cooldownReady: true
      });
      mount.mountWallScrapeCooldown = 32;
      if (scrape.state.mounts[key(mount.id)]) mount.combatMount.shakeProgress = scrape.state.mounts[key(mount.id)].shakeProgress;
      if (scrape.commands.length) applyGrappleResult(world, scrape, mount, "wall-scrape");
      if (scrape.status === "escaped") continue;
    }
    rider.grapplePhaseTick = (rider.grapplePhaseTick || 0) + dt;
    if (rider.grapplePhaseTick >= 24) {
      rider.grapplePhaseTick %= 24;
      const state = liveGrappleState(world);
      const result = advanceMountedAttack(state, rider.id, {
        attackPower: rider.traits?.attack || 1, damageScale: 0.0025
      });
      applyGrappleResult(world, result, rider, "auto-mount");
      if (mount.combatMount && result.state.mounts[key(mount.id)]) {
        const next = result.state.mounts[key(mount.id)];
        Object.assign(mount.combatMount, {
          phase: next.phase, latchTimer: next.latchTimer,
          coilProgress: next.coilProgress, biteDepth: next.biteDepth,
          shakeProgress: next.shakeProgress, biteTick: next.biteTick
        });
      }
    }
    if (mount.combatMount?.latchTimer <= 0) {
      const released = releaseBackMount(liveGrappleState(world), mount.id, true);
      applyGrappleResult(world, { ...released, status: "released" }, rider, "mount-timeout");
    }
  }

  }

  // Rolls and jaw locks are bounded contests. If nobody resolves them, the
  // initiator gets a deterministic throw/break attempt when the window ends.
  const handled = new Set();
  for (const actor of world.agents) {
    const link = actor.combatRoll || actor.combatJawLatch;
    if (!link) continue;
    const partner = world.agents.find(a => key(a.id) === key(link.partnerId));
    if (!partner || handled.has(key(actor.id)) || handled.has(key(partner.id))) continue;
    handled.add(key(actor.id)); handled.add(key(partner.id));
    // An AI-controlled participant actively works leverage instead of
    // waiting passively for the contest timer to expire.
    const aiFighter = [actor, partner].filter(item => !item.playerControlled && !item.dead)
      .sort((a, b) => ((b.traits?.attack || 1) + (b.traits?.maneuverability || 1)) -
        ((a.traits?.attack || 1) + (a.traits?.maneuverability || 1)))[0];
    if (aiFighter && (aiFighter.aiClinchThink || 0) <= 0) {
      aiFighter.aiClinchThink = 16;
      const grappleState = liveGrappleState(world);
      const kind = actor.combatJawLatch ? "jaw" : "roll";
      const wrench = kind === "jaw"
        ? wrenchJawLatch(grappleState, aiFighter.id, { attackPower: aiFighter.traits?.attack || 1, damageScale: 0.002 })
        : wrenchMutualRoll(grappleState, aiFighter.id, { attackPower: aiFighter.traits?.attack || 1, damageScale: 0.002 });
      applyGrappleResult(world, wrench, aiFighter, "ai-clinch-wrench");
    }
    const duration = Math.max(0, (link.duration || 56) - dt);
    actor.combatRoll && (actor.combatRoll.duration = duration);
    partner.combatRoll && (partner.combatRoll.duration = duration);
    actor.combatJawLatch && (actor.combatJawLatch.duration = duration);
    partner.combatJawLatch && (partner.combatJawLatch.duration = duration);
    if (duration <= 0) {
      const state = liveGrappleState(world);
      const kind = actor.combatJawLatch ? "jaw" : "roll";
      const initiator = String(actor.id) < String(partner.id) ? actor : partner;
      const result = resolveGrappleDash(state, initiator.id, {
        heading: Number.isFinite(initiator.heading) ? initiator.heading : 0,
        attackPower: initiator.traits?.attack || 1, damageScale: 0.01, kind
      });
      applyGrappleResult(world, result, initiator, "auto-clinch-resolve");
    }
  }
  return advanced;
}

/** Normalised four-way movement intent; the host simulation owns acceleration. */
export function setPlayerMovementIntent(actor, x = 0, y = 0) {
  if (!actor || actor.dead) return false;
  const length = Math.hypot(Number(x) || 0, Number(y) || 0);
  actor.playerControlled = true;
  actor.playerInput = length > 0.001
    ? { x: clamp(x / length, -1, 1), y: clamp(y / length, -1, 1) }
    : { x: 0, y: 0 };
  return true;
}


/** Lock a player-controlled centipede onto one explicit living opponent. */
export function setPlayerTarget(world, actorId, targetId = null) {
  const actor = world?.agents?.find(item => key(item.id) === key(actorId));
  if (!actor || actor.dead || actor.kind !== "centipede") return false;
  if (targetId == null) { actor.lockedTargetId = null; return true; }
  const target = world.agents.find(item => key(item.id) === key(targetId));
  if (!target || target === actor || target.dead || target.kind !== "centipede") return false;
  actor.lockedTargetId = target.id;
  return true;
}
