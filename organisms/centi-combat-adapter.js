/**
 * Centi arena -> Boids combat boundary.
 *
 * This module deliberately owns no simulation state and imports no renderer.
 * The host supplies organism snapshots; the arena adapter receives immutable
 * combat frames and returns data-only commands.
 */
export const COMBAT_PORT_API = "centi-combat/1";

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const clamp = (value, min, max) => Math.max(min, Math.min(max, finite(value, min)));
const copyObject = value => value && typeof value === "object" ? { ...value } : {};

export function toCombatantState(source, id = source?.id) {
  if (!source || id == null) throw new TypeError("A source organism and stable id are required");
  const segments = Array.isArray(source.bodySegments)
    ? source.bodySegments
    : Array.isArray(source.segments) ? source.segments : [];
  const health = clamp(source.health ?? 1, 0, 1);
  return {
    id: String(id),
    alive: source.dead !== true && source.alive !== false && health > 0,
    position: { x: finite(source.x), y: finite(source.y), z: finite(source.z) },
    velocity: { x: finite(source.vx), y: finite(source.vy), z: finite(source.vz) },
    heading: finite(source.heading, Math.atan2(finite(source.vy), finite(source.vx))),
    body: segments.map((segment, index) => ({
      index,
      x: finite(segment.x),
      y: finite(segment.y),
      z: finite(segment.z),
      radius: Math.max(0.01, finite(segment.radius, finite(segment.r, source.radius ?? 1))),
      angle: finite(segment.angle),
      pitch: finite(segment.pitch),
      gaitPhase: finite(segment.legPhase, finite(segment.phase))
    })),
    morphology: {
      segmentCount: segments.length || Math.max(0, Math.floor(finite(source.segments))),
      bodyRadius: Math.max(0.01, finite(source.bodyRadius, source.radius ?? 1)),
      branch: finite(source.morphology?.branch, finite(source.branch, -1)),
      form: finite(source.morphology?.form, finite(source.form, -1)),
      traits: copyObject(source.traits)
    },
    combat: {
      health,
      hp: finite(source.hp, health),
      maxHp: Math.max(0.01, finite(source.maxHp, 1)),
      armour: Math.max(0, finite(source.armour, finite(source.traits?.defense))),
      stamina: clamp(source.stamina ?? source.energy ?? 1, 0, 1),
      dead: source.dead === true,
      segmentHealth: Array.isArray(source.segmentHealth) ? [...source.segmentHealth] : []
    },
    state: {
      attack: source.attackAnim?.type ?? source.combatState?.action?.move ?? null,
      attackActive: source.attackAnim?.active === true,
      attackProgress: finite(source.attackAnim?.progress),
      attackDuration: Math.max(0, finite(source.attackAnim?.duration)),
      attackVariant: source.attackAnim?.variant ?? null,
      attackCharge: clamp(source.attackAnim?.chargeLevel),
      attackDamageMultiplier: Math.max(0, finite(source.attackAnim?.dmgMult, 1)),
      attackReachMultiplier: Math.max(0, finite(source.attackAnim?.reachMult, 1)),
      attackPiercesGuard: Boolean(source.attackAnim?.pierceGuard),
      attackAppliesAcid: Boolean(source.attackAnim?.applyAcid),
      comboCount: Math.max(0, Math.floor(finite(source.combo?.count))),
      shielding: Boolean(source.isShielding || source.defenseMode),
      parrying: finite(source.parryTimer) > 0,
      grappled: Boolean(source.grappledBy || source.grappling || source.jawLatch || source.constrictedBy),
      grappleMode: source.jawLatch?.mode ?? (source.constrictedBy ? "constriction" : null),
      mounted: Boolean(source.backMountedOn || source.mountedBy),
      airborne: source.pounceState?.phase === "airborne",
      rearing: finite(source.rearingLift) > 0,
      pounce: source.pounceState ? copyObject(source.pounceState) : null
    }
  };
}

/** Immutable-by-convention snapshot. Nested organism data is copied. */
export function createCombatFrame({ tick = 0, dt = 1, organisms = [], terrain = null, contacts = [] } = {}) {
  return {
    api: COMBAT_PORT_API,
    tick: Math.max(0, Math.floor(finite(tick))),
    dt: clamp(dt, 0, 4),
    organisms: organisms.map((organism, index) => toCombatantState(organism, organism?.id ?? index)),
    terrain: terrain && typeof terrain === "object" ? { ...terrain } : terrain,
    contacts: contacts.filter(Boolean).map(contact => ({ ...contact }))
  };
}

/** Data-only command envelope. The host must validate and apply commands. */
export function createCombatCommand(type, actorId, targetId = null, data = {}) {
  if (typeof type !== "string" || !type.trim()) throw new TypeError("Command type is required");
  if (actorId == null) throw new TypeError("Command actorId is required");
  return {
    api: COMBAT_PORT_API,
    type: type.trim(),
    actorId: String(actorId),
    targetId: targetId == null ? null : String(targetId),
    data: copyObject(data)
  };
}
