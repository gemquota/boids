/**
 * Combat-to-parametric-visualisation adapter.
 *
 * Produces renderer-neutral pose/deformation channels. A visualiser can map
 * these channels onto its own parameter catalogue without duplicating combat
 * rules or allowing drawing code to mutate organism state.
 */
export const COMBAT_VISUAL_API = "boids-combat-visual/1";

const clamp = (value, min = 0, max = 1) =>
  Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;

function actionPhase(action, tick) {
  if (!action) return { phase: "idle", progress: 0, intensity: 0 };
  // Centi's standalone arena exposes normalized progress/duration directly,
  // while the simulation combat kernel uses tick-window timing.
  if (Number.isFinite(action.progress)) {
    const progress = clamp(action.progress);
    if (action.active === false) return { phase: "idle", progress, intensity: 0 };
    return {
      phase: "active",
      progress,
      intensity: 0.2 + 0.8 * Math.sin(progress * Math.PI)
    };
  }
  const elapsed = Math.max(0, finite(tick) - finite(action.startTick));
  const startup = Math.max(0, finite(action.startup));
  const active = Math.max(1, finite(action.active, 1));
  const recovery = Math.max(0, finite(action.recovery));
  if (elapsed < startup) return { phase: "windup", progress: clamp(elapsed / Math.max(1, startup)), intensity: 0.25 };
  if (elapsed < startup + active) return { phase: "active", progress: clamp((elapsed - startup) / active), intensity: 1 };
  if (elapsed < startup + active + recovery) return { phase: "recovery", progress: clamp((elapsed - startup - active) / Math.max(1, recovery)), intensity: 0.35 };
  return { phase: "idle", progress: 1, intensity: 0 };
}

export function toCombatVisualFrame(organism, { tick = 0, combatState = organism?.combatState, events = [] } = {}) {
  const action = combatState?.action ?? organism?.attackAnim ?? null;
  const timing = actionPhase(action, tick);
  const latch = organism?.jawLatch ?? null;
  const constricting = Boolean(organism?.constrictingId || organism?.constrictedBy);
  const mounted = Boolean(organism?.backMountedOn || organism?.mountedBy);
  const pounce = organism?.pounceState ?? null;
  const shielding = Boolean(organism?.isShielding || organism?.defenseMode);
  const parrying = finite(organism?.parryTimer) > 0 || organism?.parryActive === true;
  const feinting = finite(organism?.feintTimer) > 0;
  const dashing = finite(organism?.dashInvuln) > 0 || finite(organism?.dashTimer) > 0;
  const rolling = Boolean(organism?.mutualRoll);
  const burrowed = Boolean(organism?.isBurrowed);
  const segments = Array.isArray(organism?.bodySegments) ? organism.bodySegments : [];
  const segmentHealth = Array.isArray(organism?.segmentHealth) ? organism.segmentHealth : [];
  const damagedSegments = segmentHealth.map((health, index) => ({
    index,
    integrity: clamp(health),
    damage: 1 - clamp(health)
  })).filter(segment => segment.damage > 0.001);

  const move = action?.move ?? action?.type ?? null;
  const attackWeight = timing.intensity;
  const grappling = Boolean(latch || constricting || organism?.grappledBy || organism?.grappling);
  const airborne = pounce?.phase === "airborne";
  const pose = {
    attack: move,
    attackPhase: timing.phase,
    attackProgress: timing.progress,
    attackWeight,
    attackVariant: action?.variant ?? action?.type ?? null,
    attackCharge: clamp(action?.chargeLevel),
    attackDamageMultiplier: Math.max(0, finite(action?.dmgMult, 1)),
    attackReachMultiplier: Math.max(0, finite(action?.reachMult, 1)),
    attackPiercesGuard: Boolean(action?.pierceGuard),
    attackAppliesAcid: Boolean(action?.applyAcid),
    recoil: move === "slam" || move === "riposte" ? attackWeight : 0,
    headPitch: (move === "hook" || move === "bite" ? -0.28 : move === "slam" ? 0.32 : 0) * attackWeight,
    bodyTension: grappling ? 1 : constricting ? 0.8 : airborne ? 0.65 : 0.12,
    bodyCurl: constricting ? 0.9 : mounted ? 0.55 : 0,
    appendageFlex: grappling ? 1 : attackWeight * 0.8,
    airborne: airborne ? 1 : 0,
    mountWeight: mounted ? 1 : 0,
    gripWeight: latch || grappling ? 1 : 0,
    shieldWeight: shielding ? 1 : 0,
    parryWeight: parrying ? 1 : 0,
    feintWeight: feinting ? 1 : 0,
    dashWeight: dashing ? 1 : 0,
    rollWeight: rolling ? 1 : 0,
    burrowWeight: burrowed ? 1 : 0,
    rearingWeight: clamp(organism?.rearingLift ?? 0)
  };

  return {
    api: COMBAT_VISUAL_API,
    organismId: organism?.id == null ? null : String(organism.id),
    tick: Math.max(0, Math.floor(finite(tick))),
    anatomy: {
      segmentCount: segments.length || Math.max(0, Math.floor(finite(organism?.segments))),
      segmentIntegrity: segmentHealth.map(value => clamp(value)),
      damagedSegments
    },
    pose,
    surface: {
      damage: clamp(1 - finite(organism?.health, 1)),
      armourStress: clamp(organism?.armourStress ?? organism?.armorStress ?? 0),
      venom: clamp(organism?.venomCoating ?? organism?.venomLevel ?? 0),
      acidBurn: clamp(organism?.acidBurn ?? 0),
      acidAttack: action?.applyAcid ? attackWeight : 0,
      venomAttack: action?.type === "spit" ? attackWeight : 0,
      warning: grappling || attackWeight > 0 ? 1 : 0
    },
    effects: events.filter(Boolean).map(event => ({
      type: String(event.type ?? "combat"),
      intensity: clamp(event.intensity ?? event.amount ?? 1),
      segmentIndex: Number.isInteger(event.segmentIndex) ? event.segmentIndex : null,
      targetId: event.targetId == null ? null : String(event.targetId)
    }))
  };
}
