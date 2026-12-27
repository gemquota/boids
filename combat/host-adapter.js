import { severCentipedeTail } from "./autotomy.js";
import { locateBodyImpact, tailSeverCount } from "./hit-location.js";
import { COMBAT_PORT_API } from "./adapter-contract.js";

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const clamp = (value, min, max) => Math.max(min, Math.min(max, finite(value, min)));
const idKey = value => String(value);

/**
 * Applies the renderer-free combat command envelope to Boids organisms.
 * Only explicitly supported commands mutate host state. Unknown commands are
 * reported, never guessed. The returned state is stored per-world so retries
 * cannot apply damage or impulses twice.
 */
export function createCombatHostState() {
  return { appliedCommandIds: new Set(), sequence: 0 };
}

function interceptDefence(world, actor, target) {
  if (!target) return null;
  world.combatEvents ||= [];
  if (finite(target.parryFrames) > 0 &&
      (target.parryTargetId == null || idKey(target.parryTargetId) === idKey(actor.id))) {
    target.parryFrames = 0;
    target.parrySuccesses = (target.parrySuccesses || 0) + 1;
    actor.combatStun = Math.max(finite(actor.combatStun), 26);
    actor.parryStunnedBy = target.id;
    actor.parryStunUntilTick = finite(world.tick) + 26;
    const state = world.playerCombatStates?.[idKey(target.id)];
    if (state) {
      state.combo.windowTag = "parry";
      state.timers.comboWindow = 90;
      state.timers.combo = Math.max(finite(state.timers.combo), 90);
    } else target.parryRiposteUntilTick = finite(world.tick) + 90;
    world.combatEvents.push({ type:"PARRY", tick:finite(world.tick), actorId:target.id, targetId:actor.id, x:target.x, y:target.y, radius:Math.max(3,finite(target.radius,3)) });
    return "parried";
  }
  if (finite(target.combatInvulnerability) > 0) {
    target.dodgeSuccesses = (target.dodgeSuccesses || 0) + 1;
    world.combatEvents.push({ type:"DODGE", tick:finite(world.tick), actorId:target.id, targetId:actor.id, x:target.x, y:target.y, radius:Math.max(3,finite(target.radius,3)) });
    return "dodged";
  }
  return null;
}

export function applyCombatCommands(world, commands = [], hostState = createCombatHostState()) {
  if (!world || !Array.isArray(world.agents)) throw new TypeError("A Boids world with agents is required");
  const byId = new Map(world.agents.map(agent => [idKey(agent.id), agent]));
  const results = [];
  for (const command of commands) {
    if (!command || command.api !== COMBAT_PORT_API || typeof command.type !== "string" || command.actorId == null) {
      results.push({ status: "invalid", command });
      continue;
    }
    const commandId = command.id == null ? null : idKey(command.id);
    if (commandId && hostState.appliedCommandIds.has(commandId)) {
      results.push({ status: "duplicate", command });
      continue;
    }
    const actor = byId.get(idKey(command.actorId));
    const target = command.targetId == null ? null : byId.get(idKey(command.targetId));
    if (!actor || actor.dead || (command.targetId != null && (!target || target.dead))) {
      results.push({ status: "stale", command });
      continue;
    }
    const data = command.data || {};
    if (command.type === "back-mount-start") {
      if (!target || !["scramble", "coiling", "neckBite"].includes(data.phase)) {
        results.push({ status: "invalid", command });
        continue;
      }
      const defence = interceptDefence(world, actor, target);
      if (defence) { results.push({ status:"rejected", reason: "grapple-"+defence, command }); continue; }
      if (actor.combatRiding || target.combatMount || actor.grappling || target.grappledBy ||
          actor.combatRoll || target.combatRoll || actor.combatJawLatch || target.combatJawLatch) {
        results.push({ status: "locked", command });
        continue;
      }
      actor.combatRiding = { victimId: target.id, phase: data.phase, latchTimer: clamp(data.latchTimer, 0, 600) };
      target.combatMount = { riderId: actor.id, phase: data.phase, latchTimer: clamp(data.latchTimer, 0, 600), shakeProgress: 0 };
      actor.grappling = target.id;
      target.grappledBy = actor.id;
      results.push({ status: "applied", type: command.type });
    } else if (command.type === "mutual-roll-start" || command.type === "jaw-latch-start") {
      if (!target || actor.combatRiding || target.combatRiding || actor.combatMount || target.combatMount ||
          actor.combatRoll || target.combatRoll || actor.combatJawLatch || target.combatJawLatch) {
        results.push({ status: target ? "locked" : "invalid", command });
        continue;
      }
      const defence = interceptDefence(world, actor, target);
      if (defence) { results.push({ status:"rejected", reason: "clinch-"+defence, command }); continue; }
      const link = command.type === "mutual-roll-start" ? "combatRoll" : "combatJawLatch";
      const record = command.type === "mutual-roll-start"
        ? { partnerId: target.id, duration: clamp(data.duration, 1, 600), leverage: clamp(data.leverage, 0, 100), direction: data.direction || { x: 1, y: 0 } }
        : { partnerId: target.id, leverage: clamp(data.leverage, 0, 100), duration: 56 };
      actor[link] = record;
      target[link] = { ...record, partnerId: actor.id };
      actor.grappling = target.id;
      target.grappledBy = actor.id;
      results.push({ status: "applied", type: command.type });
    } else if (command.type === "grapple-damage") {
      if (!target || !Number.isFinite(data.amount) || data.amount < 0) {
        results.push({ status: "invalid", command });
        continue;
      }
      const damage = clamp(data.amount, 0, 1e4);
      target.health = Math.max(0, finite(target.health, 1) - damage);
      target.injury = clamp(finite(target.injury) + damage * 0.8, 0, 1);
      target.lastDamage = damage;
      target.lastAttacker = actor.id;
      if (data.source === "mutual-roll-wrench" && Number.isFinite(data.leverage)) {
        if (actor.combatRoll) actor.combatRoll.leverage = clamp(data.leverage, 0, 100);
        if (target.combatRoll) target.combatRoll.leverage = clamp(data.leverage, 0, 100);
      }
      if (data.source === "jaw-latch-wrench" && Number.isFinite(data.leverage)) {
        if (actor.combatJawLatch) actor.combatJawLatch.leverage = clamp(data.leverage, 0, 100);
        if (target.combatJawLatch) target.combatJawLatch.leverage = clamp(data.leverage, 0, 100);
      }
      if (target.health <= 0) target.pendingCombatDeath = true;
      results.push({ status: "applied", type: command.type, damage });
    } else if (command.type === "grapple-throw" || command.type === "back-mount-release") {
      if (!target) {
        results.push({ status: "invalid", command });
        continue;
      }
      const velocity = data.velocity || {};
      const launchSpeed = clamp(data.launchSpeed, 0, 40);
      clearGrappleLinks(actor, target);
      if (command.type === "grapple-throw") {
        const damage = clamp(data.damage, 0, 1e4);
        target.health = Math.max(0, finite(target.health, 1) - damage);
        target.injury = clamp(finite(target.injury) + damage * 0.8, 0, 1);
        target.lastDamage = damage;
        target.lastAttacker = actor.id;
        target.vx = finite(target.vx) + finite(velocity.x);
        target.vy = finite(target.vy) + finite(velocity.y);
        target.vz = finite(target.vz) + finite(data.vz);
        target.combatStun = Math.max(finite(target.combatStun), clamp(data.stunFrames, 0, 600));
      if (target.health <= 0) target.pendingCombatDeath = true;
      } else if (data.throwAway) {
        const dx = finite(target.x) - finite(actor.x), dy = finite(target.y) - finite(actor.y);
        const length = Math.hypot(dx, dy) || 1;
        target.vx = finite(target.vx) + dx / length * launchSpeed;
        target.vy = finite(target.vy) + dy / length * launchSpeed;
        target.combatStun = Math.max(finite(target.combatStun), clamp(data.stunFrames, 0, 600));
      }
      results.push({ status: "applied", type: command.type });
    } else if (command.type === "attack-start") {
      const attack = data.attack || data;
      if (actor.kind !== "centipede" || typeof attack.variant !== "string" ||
          !Number.isFinite(attack.duration) || !Number.isFinite(attack.damageMultiplier)) {
        results.push({ status: "invalid", command });
        continue;
      }
      actor.attackAnim = {
        type: "bite", variant: attack.variant, active: true,
        remaining: clamp(attack.duration, 1, 60),
        chargeLevel: clamp(attack.chargeLevel, 0, 1),
        overdrive: attack.overdrive === true
      };
      actor.attackState = { ...attack, startedAtTick: finite(world.tick) };
      let hit = null;
      if (target) {
        const dx = finite(target.x) - finite(actor.x), dy = finite(target.y) - finite(actor.y);
        const distance = Math.hypot(dx, dy);
        const reach = (finite(actor.radius, 3) + finite(target.radius, 3) * 1.15) *
          clamp(attack.reachMultiplier, 0.5, 2.5);
        const heading = Number.isFinite(actor.heading) ? actor.heading : Math.atan2(finite(actor.vy), finite(actor.vx));
        const facing = distance > 1e-6 ? (dx * Math.cos(heading) + dy * Math.sin(heading)) / distance : 1;
        if (distance <= reach && facing >= -0.05) {
        world.combatEvents ||= [];
        const canParry = finite(target.parryFrames) > 0 &&
          (target.parryTargetId == null || idKey(target.parryTargetId) === idKey(actor.id));
        if (canParry) {
          target.parryFrames = 0;
          target.parrySuccesses = (target.parrySuccesses || 0) + 1;
          actor.combatStun = Math.max(finite(actor.combatStun), 26);
          actor.parryStunnedBy = target.id;
          actor.parryStunUntilTick = finite(world.tick) + 26;
          const playerState = world.playerCombatStates?.[idKey(target.id)];
          if (playerState) {
            playerState.combo.windowTag = "parry";
            playerState.timers.comboWindow = 90;
            playerState.timers.combo = Math.max(finite(playerState.timers.combo), 90);
          } else target.parryRiposteUntilTick = finite(world.tick) + 90;
          hit = { parried: true, damage: 0 };
          world.combatEvents.push({ type: "PLAYER_PARRY", tick: finite(world.tick), actorId: target.id, targetId: actor.id, x: target.x, y: target.y, angle: Math.atan2(dy, dx), radius: Math.max(3, finite(target.radius, 3)) });
        } else if (finite(target.combatInvulnerability) > 0) {
          hit = { dodged: true, damage: 0 };
          target.dodgeSuccesses = (target.dodgeSuccesses || 0) + 1;
          world.combatEvents.push({ type: "PLAYER_DODGE", tick: finite(world.tick), actorId: target.id, targetId: actor.id, x: target.x, y: target.y, angle: Math.atan2(dy, dx), radius: Math.max(3, finite(target.radius, 3)) });
        } else {
          const impact = locateBodyImpact(target, finite(actor.x), finite(actor.y));
          const base = Math.max(0.002, finite(actor.traits?.attack, 1) *
            finite(actor.traits?.damage, 0.4) * 0.075);
          const charge = 1 + clamp(attack.chargeLevel, 0, 1) * 0.75;
          const combo = clamp(attack.damageMultiplier, 0, 3);
          const armour = Math.max(0, finite(target.traits?.defense, finite(target.armour)));
          const damage = Math.min(0.42, base * charge * combo / (1 + armour * 0.08));
          target.health = Math.max(0, finite(target.health, 1) - damage);
          target.injury = clamp(finite(target.injury) + damage * 0.8, 0, 1);
          target.lastDamage = damage;
          target.lastAttacker = actor.id;
          target.lastHitLocation = impact;
          actor.lastCombatHitTick = finite(world.tick);
          hit = { damage, ...impact };
          if (target.health <= 0) target.pendingCombatDeath = true;
          world.combatEvents.push({ type: "PLAYER_STRIKE", tick: finite(world.tick), actorId: actor.id, targetId: target.id, x: target.x, y: target.y, angle: Math.atan2(dy, dx), radius: Math.max(3, finite(target.radius, 3)), ...hit });
        }
        if (world.combatEvents.length > 160) world.combatEvents.splice(0, world.combatEvents.length - 160);
        }
      }
      results.push({ status: "applied", type: command.type, hit });
    } else if (command.type === "parry-start") {
      if (actor.kind !== "centipede" || !Number.isFinite(data.activeFrames)) {
        results.push({ status: "invalid", command });
        continue;
      }
      actor.parryFrames = Math.max(finite(actor.parryFrames), clamp(data.activeFrames, 1, 90));
      actor.parryTargetId = target?.id ?? null;
      actor.parryStartedAtTick = finite(world.tick);
      results.push({ status: "applied", type: command.type, activeFrames: actor.parryFrames });
    } else if (command.type === "dash") {
      if (actor.kind !== "centipede" || !Number.isFinite(data.invulnerabilityFrames)) {
        results.push({ status: "invalid", command });
        continue;
      }
      let dx = target ? finite(target.x) - finite(actor.x) : Math.cos(finite(actor.heading));
      let dy = target ? finite(target.y) - finite(actor.y) : Math.sin(finite(actor.heading));
      const length = Math.hypot(dx, dy) || 1;
      const impulse = clamp(data.impulse ?? 5.2, 0.5, 12);
      actor.vx = finite(actor.vx) + dx / length * impulse;
      actor.vy = finite(actor.vy) + dy / length * impulse;
      actor.combatInvulnerability = Math.max(finite(actor.combatInvulnerability), clamp(data.invulnerabilityFrames, 0, 60));
      actor.dashStartedAtTick = finite(world.tick);
      results.push({ status: "applied", type: command.type, impulse });
    } else if (command.type === "special-impact") {
      if (!target || actor.kind !== "centipede" || target.kind !== "centipede" ||
          !["venom", "pounce"].includes(data.kind) || !Number.isFinite(data.damage) ||
          !Number.isFinite(data.reach) || !data.direction ||
          !Number.isFinite(data.direction.x) || !Number.isFinite(data.direction.y)) {
        results.push({ status: "invalid", command });
        continue;
      }
      const dx = finite(target.x) - finite(actor.x), dy = finite(target.y) - finite(actor.y);
      const distance = Math.hypot(dx, dy);
      const reach = clamp(data.reach, 0, 100);
      const directionLength = Math.hypot(data.direction.x, data.direction.y) || 1;
      if (distance > reach || Math.hypot(data.direction.x, data.direction.y) < 0.5 ||
          (dx * data.direction.x + dy * data.direction.y) / (distance || 1) < 0.35 ||
          (actor.specialAttackCooldown || 0) > 0) {
        results.push({ status: "rejected", reason: "special-hit-validation", command });
        continue;
      }
      const defence = interceptDefence(world, actor, target);
      if (defence) { results.push({ status:"applied", type:command.type, kind:data.kind, [defence]:true, damage:0 }); continue; }
      const damage = clamp(data.damage, 0, 0.5);
      target.health = Math.max(0, finite(target.health, 1) - damage);
      target.injury = clamp(finite(target.injury) + damage * 0.8, 0, 1);
      target.lastDamage = damage;
      target.lastAttacker = actor.id;
      actor.specialAttackCooldown = 110;
      if (data.kind === "venom") {
        const dps = clamp(data.toxinDps, 0, 0.04);
        const duration = clamp(data.toxinFrames, 0, 360);
        if (dps > 0 && duration > 0) {
          target.combatToxins ||= [];
          target.combatToxins.push({ sourceId: actor.id, dps, remaining: duration });
          if (target.combatToxins.length > 4) target.combatToxins.shift();
        }
      } else {
        const launch = clamp(data.launch, 0, 8);
        actor.vx = finite(actor.vx) + data.direction.x / directionLength * launch;
        actor.vy = finite(actor.vy) + data.direction.y / directionLength * launch;
        target.vx = finite(target.vx) + data.direction.x / directionLength * launch * 0.45;
        target.vy = finite(target.vy) + data.direction.y / directionLength * launch * 0.45;
        target.combatStun = Math.max(finite(target.combatStun), clamp(data.stunFrames, 0, 36));
      }
      // The predation lifecycle owns death, carcass and kill accounting.
      results.push({ status: "applied", type: command.type, kind: data.kind, damage });
    } else if (command.type === "vault-start") {
      if (actor.kind !== "centipede" || actor.airborne || finite(actor.vaultCooldown) > 0 ||
          !data.direction || !Number.isFinite(data.direction.x) || !Number.isFinite(data.direction.y) ||
          !Number.isFinite(data.launchSpeed) || !Number.isFinite(data.verticalSpeed) ||
          !Number.isFinite(data.range) || !Number.isFinite(data.travelDistance)) { results.push({ status: "invalid", command }); continue; }
      const length = Math.hypot(data.direction.x, data.direction.y);
      if (length < 0.5 || data.launchSpeed < 0 || data.launchSpeed > 6 ||
          data.verticalSpeed < 1 || data.verticalSpeed > 7 || data.range < 2 || data.range > 80 || data.travelDistance < 2 || data.travelDistance > data.range) {
        results.push({ status: "rejected", reason: "vault-validation", command }); continue;
      }
      actor.vx = finite(actor.vx) + data.direction.x / length * data.launchSpeed;
      actor.vy = finite(actor.vy) + data.direction.y / length * data.launchSpeed;
      actor.z = Math.max(0, finite(actor.z));
      actor.vz = data.verticalSpeed;
      actor.vaultDirection = { x: data.direction.x / length, y: data.direction.y / length };
      actor.vaultHorizontalSpeed = clamp(data.travelDistance / (2 * data.verticalSpeed / 0.075), 0.05, 1.65);
      actor.airborne = true;
      actor.vaultCooldown = 72;
      actor.landingImpactPending = false;
      results.push({ status: "applied", type: command.type, verticalSpeed: actor.vz });
    } else if (command.type === "segment-sweep") {
      if (!target || actor.kind !== "centipede" || target.kind !== "centipede" || !Number.isFinite(data.segmentIndex) || !Number.isFinite(data.segmentCount) || !Number.isFinite(data.impactX) || !Number.isFinite(data.impactY) || !Number.isFinite(data.reach) || !Number.isFinite(data.damage) || !data.direction || !Number.isFinite(data.direction.x) || !Number.isFinite(data.direction.y)) { results.push({ status: "invalid", command }); continue; }
      const impact = locateBodyImpact(target, data.impactX, data.impactY);
      const count = Math.min(Math.max(1, Math.floor(target.segments || 1)), impact.segmentCount);
      const point = target.bodySegments?.[impact.segmentIndex];
      let dx = finite(point?.x) - finite(actor.x), dy = finite(point?.y) - finite(actor.y), length = Math.hypot(dx, dy);
      if (length < 0.5) { dx = finite(target.x) - finite(actor.x); dy = finite(target.y) - finite(actor.y); length = Math.hypot(dx, dy) || 1; }
      const directionLength = Math.hypot(data.direction.x, data.direction.y);
      if ((actor.segmentSweepCooldown || 0) > 0 || impact.segmentIndex !== data.segmentIndex || count !== data.segmentCount || impact.distance > clamp(data.reach, 0, 40) || directionLength < 0.5 || (dx * data.direction.x + dy * data.direction.y) / (length * directionLength) < 0.55) { results.push({ status: "rejected", reason: "segment-sweep-validation", command }); continue; }
      const defence = interceptDefence(world, actor, target);
      if (defence) { results.push({ status:"applied", type:command.type, [defence]:true, segmentIndex:impact.segmentIndex, segmentDamage:0, severed:0 }); continue; }
      const index = impact.segmentIndex;
      target.segmentDamage ||= [];
      target.segmentDamage[index] = clamp(finite(target.segmentDamage[index]) + clamp(data.damage, 0, 0.35), 0, 1);
      target.lastSegmentImpact = { index, damage: data.damage, tick: finite(world.tick), attackerId: actor.id };
      actor.segmentSweepCooldown = 18;
      let severed = null;
      if (impact.region === "tail" && target.segmentDamage[index] >= 0.3) {
        const lost = Math.max(1, count - index);
        severed = severCentipedeTail(target, lost, world.tick, "segment-sweep");
        if (severed.status === "severed") {
          target.lostSegments = (target.lostSegments || 0) + severed.lost;
          world.meatChunks ||= [];
          const origin = severed.detached.points[0] || { x: target.x, y: target.y };
          const chunk = { ...severed.detached, id: world.nextMeatId = (world.nextMeatId || 0) + 1,
            x: origin.x, y: origin.y, vx: finite(target.vx) * 0.35, vy: finite(target.vy) * 0.35,
            mass: severed.detached.mass, initialMass: severed.detached.mass,
            radius: Math.max(2, Math.sqrt(Math.max(1, severed.detached.segments)) * (target.radius || 3) * 0.38),
            age: 0, sourceId: target.id, kind: "centipede-segment-chunk" };
          world.meatChunks.push(chunk);
        }
      }
      results.push({ status: "applied", type: command.type, segmentIndex: index,
        segmentDamage: target.segmentDamage[index], severed: severed?.status === "severed" ? severed.lost : 0 });
    } else if (command.type === "tail-hook") {
      if (!target || target.kind !== "centipede" ||
          !Number.isFinite(data.damage) || !Number.isFinite(data.segmentIndex) ||
          !Number.isFinite(data.segmentCount) || !Number.isFinite(data.reach) ||
          !Number.isFinite(data.impactX) || !Number.isFinite(data.impactY)) {
        results.push({ status: "invalid", command });
        continue;
      }
      const impact = locateBodyImpact(target, data.impactX, data.impactY);
      const currentCount = Math.min(Math.max(1, Math.floor(target.segments || 1)), impact.segmentCount);
      const required = tailSeverCount({
        segmentCount: currentCount, segmentIndex: impact.segmentIndex,
        damage: data.damage, threshold: data.threshold
      });
      if (impact.region !== "tail" || impact.segmentIndex !== data.segmentIndex ||
          currentCount !== data.segmentCount || impact.distance > data.reach ||
          required <= 0 || required !== data.segments) {
        results.push({ status: "rejected", reason: "tail-hit-validation", command });
        continue;
      }
      const defence = interceptDefence(world, actor, target);
      if (defence) { results.push({ status:"applied", type:command.type, [defence]:true, lost:0 }); continue; }
      const severed = severCentipedeTail(target, required, world.tick, "tail-hook");
      if (severed.status !== "severed") {
        results.push({ status: severed.status, command });
        continue;
      }
      target.lostSegments = (target.lostSegments || 0) + severed.lost;
      world.meatChunks ||= [];
      const origin = severed.detached.points[0] || { x: target.x, y: target.y };
      const chunk = {
        ...severed.detached,
        id: world.nextMeatId = (world.nextMeatId || 0) + 1,
        x: origin.x, y: origin.y,
        vx: finite(target.vx) * 0.35, vy: finite(target.vy) * 0.35,
        mass: severed.detached.mass, initialMass: severed.detached.mass,
        radius: Math.max(2, Math.sqrt(Math.max(1, severed.detached.segments)) * (target.radius || 3) * 0.38),
        age: 0, sourceId: target.id, kind: "centipede-segment-chunk"
      };
      world.meatChunks.push(chunk);
      results.push({ status: "applied", type: command.type, lost: severed.lost, remaining: severed.remaining, chunkId: chunk.id });
    } else if (command.type === "segment-sever") {
      if (!target || !Number.isFinite(data.segments) || data.segments <= 0) {
        results.push({ status: "invalid", command });
        continue;
      }
      const severed = severCentipedeTail(target, data.segments, world.tick, data.cause || "combat");
      if (severed.status !== "severed") {
        results.push({ status: severed.status, command });
        continue;
      }
      world.meatChunks ||= [];
      const points = severed.detached.points;
      const origin = points[0] || { x: target.x, y: target.y };
      const chunk = {
        ...severed.detached,
        id: world.nextMeatId = (world.nextMeatId || 0) + 1,
        x: origin.x, y: origin.y,
        vx: finite(target.vx) * 0.35, vy: finite(target.vy) * 0.35,
        mass: severed.detached.mass,
        initialMass: severed.detached.mass,
        radius: Math.max(2, Math.sqrt(Math.max(1, severed.detached.segments)) * (target.radius || 3) * 0.38),
        age: 0, sourceId: target.id, kind: "centipede-segment-chunk"
      };
      world.meatChunks.push(chunk);
      results.push({ status: "applied", type: command.type, lost: severed.lost, remaining: severed.remaining, chunkId: chunk.id });
    } else if (command.type === "grapple-break") {
      if (!target) {
        results.push({ status: "invalid", command });
        continue;
      }
      clearGrappleLinks(actor, target);
      const recoil = clamp(data.recoil, -30, 30);
      const dx = finite(actor.x) - finite(target.x), dy = finite(actor.y) - finite(target.y);
      const length = Math.hypot(dx, dy) || 1;
      actor.vx = finite(actor.vx) + dx / length * recoil;
      actor.vy = finite(actor.vy) + dy / length * recoil;
      actor.combatInvulnerability = Math.max(finite(actor.combatInvulnerability), clamp(data.invulnerabilityFrames, 0, 300));
      results.push({ status: "applied", type: command.type });
    } else {
      results.push({ status: "unsupported", type: command.type });
      continue;
    }
    if (commandId) {
      hostState.appliedCommandIds.add(commandId);
      if (hostState.appliedCommandIds.size > 4096) hostState.appliedCommandIds.delete(hostState.appliedCommandIds.values().next().value);
    }
  }
  return { hostState, results };
}

function clearGrappleLinks(actor, target) {
  if (!actor || !target) return;
  if (String(actor.grappling) === String(target.id)) delete actor.grappling;
  if (String(actor.grappledBy) === String(target.id)) delete actor.grappledBy;
  if (String(target.grappling) === String(actor.id)) delete target.grappling;
  if (String(target.grappledBy) === String(actor.id)) delete target.grappledBy;
  for (const key of ["combatRiding", "combatMount", "combatRoll", "combatJawLatch"]) {
    if (String(actor[key]?.victimId ?? actor[key]?.riderId ?? actor[key]?.partnerId) === String(target.id)) delete actor[key];
    if (String(target[key]?.victimId ?? target[key]?.riderId ?? target[key]?.partnerId) === String(actor.id)) delete target[key];
  }
}
