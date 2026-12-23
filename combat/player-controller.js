import {
  createCombatState, advanceCombatState,
  requestPrimaryAttack, requestParry, requestDash
} from "./engine.js";
import { applyCombatCommands, createCombatHostState } from "./host-adapter.js";
import { createVaultCommand } from "./vault.js";
import { createTailHookCommand } from "./tail-hook.js";
import { createSpecialAttackCommand } from "./special-attacks.js";
import { createGrappleState, startBackMount } from "./grappling.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const key = value => String(value);

function targetFor(world, actor, range = Infinity) {
  return world.agents
    .filter(candidate => candidate !== actor && !candidate.dead && candidate.kind === "centipede")
    .map(candidate => ({ candidate, distance: Math.hypot(candidate.x - actor.x, candidate.y - actor.y) }))
    .filter(item => item.distance <= range)
    .sort((a, b) => a.distance - b.distance)[0]?.candidate ?? null;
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
  const targetRange = action === "dash" || action === "vault" ? 140 :
    action === "hook" ? 28 : action === "grapple" ? 14 : 58;
  const target = targetFor(world, actor, targetRange);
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
  } else return { status: "unsupported-action", command: null };
  world.playerCombatStates[key(actor.id)] = result.state;
  if (!result.command) return { status: result.status, command: null, state: result.state };
  result.command.id = `player:${actor.id}:${Math.floor(result.state.tick)}:${action}:${(world.playerCombatSequence = (world.playerCombatSequence || 0) + 1)}`;
  const applied = applyCombatCommands(world, [result.command], world.combatHostState).results[0];
  return { status: applied?.status === "applied" ? result.status : applied?.status || "rejected", command: result.command, applied, state: result.state };
}

/** Advance player action windows on the same simulation clock as the field. */
export function advancePlayerCombat(world, dt = 1) {
  if (!world?.agents || !world.playerCombatStates) return 0;
  let advanced = 0;
  for (const actor of world.agents) {
    const state = world.playerCombatStates[key(actor.id)];
    if (!state) continue;
    const next = advanceCombatState(state, dt);
    syncFlags(next, actor);
    world.playerCombatStates[key(actor.id)] = next;
    if (actor.attackAnim) {
      actor.attackAnim.remaining = Math.max(0, (actor.attackAnim.remaining || 0) - dt);
      actor.attackAnim.active = actor.attackAnim.remaining > 0;
      if (!actor.attackAnim.active) actor.attackAnim = null;
    }
    advanced++;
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
