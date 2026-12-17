/**
 * Renderer-independent centipede combat kernel.
 * Pure functions only: the host owns organism state, clocks, resources and effects.
 */
export const COMBAT_ENGINE_API = "boids-centipede-combat/1";

export const COMBAT_MOVES = Object.freeze({
  bite: Object.freeze({ startup: 5, active: 7, recovery: 18, reach: 1.35, arcCos: -0.15, damage: 12, armourPen: 0.08, poise: 0.18, segmentScale: 1 }),
  hook: Object.freeze({ startup: 9, active: 8, recovery: 26, reach: 2.15, arcCos: -0.55, damage: 16, armourPen: 0.22, poise: 0.32, segmentScale: 0.9 }),
  slam: Object.freeze({ startup: 16, active: 5, recovery: 38, reach: 1.8, arcCos: -0.8, damage: 24, armourPen: 0.35, poise: 0.75, segmentScale: 1.35 }),
  riposte: Object.freeze({ startup: 2, active: 8, recovery: 24, reach: 1.55, arcCos: -0.35, damage: 20, armourPen: 0.5, poise: 0.5, segmentScale: 1.1 })
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

export function createCombatState(overrides = {}) {
  return {
    api: COMBAT_ENGINE_API,
    tick: 0,
    action: null,
    cooldown: 0,
    stun: 0,
    combo: 0,
    comboTimer: 0,
    lastHitTick: -Infinity,
    ...overrides
  };
}

export function beginCombatMove(state, moveName, tick, options = {}) {
  const move = COMBAT_MOVES[moveName];
  if (!move || !state || state.stun > 0 || state.cooldown > 0 || state.action) return null;
  const charge = clamp(options.charge ?? 0, 0, 1);
  const scale = 1 + charge * 0.42;
  const action = {
    id: String(options.id ?? `${options.actorId ?? "actor"}:${moveName}:${Math.floor(tick)}`),
    move: moveName,
    startTick: Math.max(0, Math.floor(finite(tick))),
    startup: Math.max(0, Math.round(move.startup / clamp(options.speedScale ?? 1, 0.25, 3))),
    active: Math.max(1, Math.round(move.active / clamp(options.speedScale ?? 1, 0.25, 3))),
    recovery: Math.max(0, Math.round(move.recovery / clamp(options.speedScale ?? 1, 0.25, 3))),
    reach: move.reach * scale,
    damage: move.damage * scale,
    armourPen: move.armourPen,
    poise: move.poise * scale,
    segmentScale: move.segmentScale,
    hitIds: []
  };
  return { ...state, tick: Math.max(0, Math.floor(finite(tick))), action, cooldown: action.startup + action.active + action.recovery };
}

export function advanceCombatState(state, ticks = 1) {
  if (!state) return createCombatState();
  const step = Math.max(0, Math.floor(finite(ticks)));
  const next = { ...state, tick: finite(state.tick) + step, cooldown: Math.max(0, finite(state.cooldown) - step), stun: Math.max(0, finite(state.stun) - step), comboTimer: Math.max(0, finite(state.comboTimer) - step) };
  if (next.comboTimer === 0) next.combo = 0;
  if (next.action) {
    const elapsed = next.tick - next.action.startTick;
    const total = next.action.startup + next.action.active + next.action.recovery;
    if (elapsed >= total) next.action = null;
  }
  return next;
}

export function evaluateMeleeHit(attacker, target, action, tick) {
  if (!attacker || !target || !action || target.alive === false || target.dead || attacker.id === target.id) return { hit: false, reason: "invalid-target" };
  const elapsed = finite(tick) - finite(action.startTick);
  if (elapsed < action.startup || elapsed >= action.startup + action.active) return { hit: false, reason: "inactive-window" };
  const hitIds = new Set(action.hitIds || []);
  if (hitIds.has(String(target.id))) return { hit: false, reason: "already-hit" };
  const ax = finite(attacker.x), ay = finite(attacker.y), tx = finite(target.x), ty = finite(target.y);
  const dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy);
  const reach = Math.max(0, finite(action.reach, 1)) * Math.max(0.01, finite(attacker.radius, 1) + finite(target.radius, 1));
  if (d > reach) return { hit: false, reason: "out-of-range" };
  const heading = finite(attacker.heading);
  const facing = d > 1e-8 ? (dx * Math.cos(heading) + dy * Math.sin(heading)) / d : 1;
  const move = COMBAT_MOVES[action.move] || COMBAT_MOVES.bite;
  if (facing < move.arcCos) return { hit: false, reason: "outside-arc" };
  return { hit: true, targetId: String(target.id), distance: d, facing, hitIds: [...hitIds, String(target.id)] };
}

export function applyCombatDamage(target, action, options = {}) {
  if (!target || !action) return { target, damage: 0, events: [] };
  const armour = Math.max(0, finite(target.armour, target.traits?.defense ?? 0));
  const penetration = clamp(action.armourPen ?? 0, 0, 1);
  const mitigation = clamp(armour * (1 - penetration), 0, 0.9);
  const combo = 1 + clamp(finite(options.combo), 0, 10) * 0.06;
  const raw = Math.max(0, finite(action.damage)) * combo;
  const damage = Math.max(0, raw * (1 - mitigation));
  // Boids stores organism health as 0..1; the standalone Centi harness uses
  // currentHp/maxHealth. Normalize internally to HP, then preserve host units.
  const hasCurrentHp = Number.isFinite(target.currentHp);
  const maxHealth = Math.max(1, finite(target.maxHealth, 100));
  const currentHp = hasCurrentHp ? Math.max(0, target.currentHp) : clamp(finite(target.health, 1), 0, 1) * maxHealth;
  const remainingHp = Math.max(0, currentHp - damage);
  const health = hasCurrentHp || Number.isFinite(target.maxHealth)
    ? remainingHp / maxHealth
    : remainingHp / maxHealth;
  const next = {
    ...target,
    health,
    ...(hasCurrentHp ? { currentHp: remainingHp } : {}),
    alive: remainingHp > 0,
    dead: remainingHp <= 0
  };
  const events = [{ type: "damage", targetId: String(target.id), amount: damage, move: action.move || "unknown" }];
  const segments = Array.isArray(target.segments) ? target.segments.map(segment => ({ ...segment })) : [];
  if (segments.length && options.segmentIndex != null) {
    const index = Math.floor(options.segmentIndex);
    if (index > 0 && index < segments.length) {
      const segment = segments[index];
      const segmentMaxHp = Math.max(1, finite(segment.maxHp, 20));
      const segmentDamage = damage * Math.max(0, finite(action.segmentScale, 1));
      segment.maxHp = segmentMaxHp;
      segment.hp = Math.max(0, finite(segment.hp, segmentMaxHp) - segmentDamage);
      if (segment.hp <= 0 && options.allowSever === true && index >= Math.max(1, Math.floor(options.minimumSeverIndex ?? 1))) {
        next.segments = segments.slice(0, index);
        events.push({ type: "segment-severed", targetId: String(target.id), segmentIndex: index, count: segments.length - index });
      } else {
        next.segments = segments;
      }
    } else {
      next.segments = segments;
    }
  }
  if (health <= 0) events.push({ type: "defeated", targetId: String(target.id) });
  return { target: next, damage, events };
}

export function resolveParry({ defender, attacker, tick, parryWindow = 54, riposteWindow = 125 } = {}) {
  if (!defender || !attacker || defender.dead || attacker.dead) return { parried: false, reason: "invalid-combatant" };
  const age = finite(tick) - finite(defender.parryStartTick, -Infinity);
  if (defender.parryActive !== true || age < 0 || age > parryWindow) return { parried: false, reason: "outside-window" };
  return {
    parried: true,
    attackerStun: 18,
    defenderRiposteUntil: finite(tick) + riposteWindow,
    event: { type: "parry", defenderId: String(defender.id), attackerId: String(attacker.id), tick: Math.floor(tick) }
  };
}
