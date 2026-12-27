import { createCombatCommand } from "./adapter-contract.js";

export const COMBAT_ENGINE_API = "centi-combat/1";
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const DEFAULT_COOLDOWNS = Object.freeze({ primary: 0, special: 0, dash: 0, parry: 0, feint: 0, hook: 0, stomp: 0 });

export function createCombatState(overrides = {}) {
  return {
    tick: Math.max(0, Number(overrides.tick) || 0),
    adrenaline: clamp(overrides.adrenaline ?? 0, 0, 1),
    cooldowns: { ...DEFAULT_COOLDOWNS, ...(overrides.cooldowns || {}) },
    timers: { attack: 0, parry: 0, dashInvulnerability: 0, feint: 0, stun: 0, combo: 0, comboWindow: 0, ...(overrides.timers || {}) },
    combo: { step: 0, hits: 0, windowTag: null, lastMove: "", ...(overrides.combo || {}) },
    attack: overrides.attack ? { ...overrides.attack } : null,
    bufferedAction: overrides.bufferedAction ? { ...overrides.bufferedAction } : null,
    flags: { dead: false, burrowed: false, mounted: false, grappled: false, airborne: false, ...(overrides.flags || {}) }
  };
}

export function advanceCombatState(state, dt = 1) {
  const next = createCombatState(state);
  const step = clamp(dt, 0, 120);
  next.tick += step;
  for (const key of Object.keys(next.cooldowns)) next.cooldowns[key] = Math.max(0, (Number(next.cooldowns[key]) || 0) - step);
  for (const key of Object.keys(next.timers)) next.timers[key] = Math.max(0, (Number(next.timers[key]) || 0) - step);
  if (next.timers.attack <= 0) next.attack = null;
  if (next.timers.combo <= 0) {
    next.combo.step = 0;
    next.combo.windowTag = null;
    next.timers.comboWindow = 0;
  }
  if (next.timers.comboWindow <= 0) next.combo.windowTag = null;
  if (next.bufferedAction && next.tick > next.bufferedAction.expiresAtTick) next.bufferedAction = null;
  return next;
}

export function openCombatWindow(state, tag, frames = 90) {
  const next = createCombatState(state);
  next.combo.windowTag = tag;
  next.timers.comboWindow = Math.max(1, Number(frames) || 1);
  return next;
}

export function registerCombatHit(state, moveLabel = "", finisher = false) {
  const next = createCombatState(state);
  next.combo.hits = Math.min(99, next.combo.hits + 1);
  next.timers.combo = 160;
  if (moveLabel) next.combo.lastMove = moveLabel;
  next.adrenaline = Math.min(1, (Number(next.adrenaline) || 0) + (finisher ? 0.18 : 0.09));
  return next;
}

export function comboDamageMultiplier(state) {
  return 1 + Math.min(0.6, Math.max(0, (Number(state?.combo?.hits) || 0) - 1) * 0.06);
}

export function previewPrimaryMove(state) {
  if (state.flags?.mounted) return { variant: "mount-response", damageMultiplier: 1, reachMultiplier: 1 };
  if (state.flags?.grappled) return { variant: "grapple-wrench", damageMultiplier: 1, reachMultiplier: 1 };
  if (state.flags?.airborne) return { variant: "cobra-drop", damageMultiplier: 1.4, reachMultiplier: 1.3 };
  const tag = state.combo?.windowTag;
  if (state.timers?.comboWindow > 0 && tag) {
    const windows = {
      parry: { variant: "riposte", damageMultiplier: 1.85, reachMultiplier: 1.35, pierceGuard: true },
      dash: { variant: "lunge", damageMultiplier: 1.45, reachMultiplier: 1.42, pierceGuard: true },
      hook: { variant: "venom-fang", damageMultiplier: 1.38, reachMultiplier: 1.2, applyAcid: true },
      spit: { variant: "venom-fang", damageMultiplier: 1.38, reachMultiplier: 1.2, applyAcid: true },
      feint: { variant: "ambush", damageMultiplier: 1.42, reachMultiplier: 1.25 }
    };
    if (windows[tag]) return windows[tag];
  }
  if (state.timers?.combo > 0 && state.combo?.step === 1) return { variant: "twin-rend", damageMultiplier: 1.24, reachMultiplier: 1.15 };
  if (state.timers?.combo > 0 && state.combo?.step === 2) return { variant: "seismic-crusher", damageMultiplier: 1.55, reachMultiplier: 1.32 };
  return { variant: "fang-slash", damageMultiplier: 1, reachMultiplier: 1 };
}

export function requestPrimaryAttack(state, actorId, targetId = null, { chargeLevel = 0, allowQueue = true } = {}) {
  const next = createCombatState(state);
  if (next.flags.dead || next.flags.burrowed || next.timers.stun > 0) return { state: next, status: "locked", command: null };
  if (next.flags.mounted) return { state: next, status: "requires-mount-response", command: null };
  if (next.flags.grappled) return { state: next, status: "requires-grapple-response", command: null };
  if (next.flags.airborne) return { state: next, status: "requires-aerial-resolution", command: null };
  const wait = Math.max(next.cooldowns.primary, next.timers.attack);
  if (wait > 0) {
    if (allowQueue && wait <= 22) {
      next.bufferedAction = { action: "primary", targetId, chargeLevel: clamp(chargeLevel, 0, 1), expiresAtTick: next.tick + 20 };
      return { state: next, status: "queued", command: null };
    }
    return { state: next, status: "locked", command: null };
  }
  const move = previewPrimaryMove(next);
  next.bufferedAction = null;
  const isOverdrive = chargeLevel >= 0.45;
  const duration = move.variant === "seismic-crusher" ? 23 : move.variant === "riposte" ? 20 : move.variant === "fang-slash" ? 19 : 18;
  const cooldown = move.variant === "seismic-crusher" ? 22 : move.variant === "riposte" ? 18 : move.variant === "fang-slash" ? 17 : 16;
  next.attack = { type: "bite", variant: move.variant, duration, chargeLevel: clamp(chargeLevel, 0, 1), damageMultiplier: move.damageMultiplier * comboDamageMultiplier(next), reachMultiplier: move.reachMultiplier, pierceGuard: !!move.pierceGuard, applyAcid: !!move.applyAcid, overdrive: isOverdrive, finisher: move.variant === "seismic-crusher" || move.variant === "riposte" };
  next.timers.attack = duration;
  next.cooldowns.primary = cooldown;
  next.combo.step = move.variant === "seismic-crusher" ? 0 : move.variant === "riposte" || move.variant === "ambush" ? 2 : move.variant === "twin-rend" ? 2 : Math.min(2, next.combo.step + 1);
  if (["riposte", "lunge", "venom-fang", "ambush"].includes(move.variant)) {
    next.combo.windowTag = null;
    next.timers.comboWindow = 0;
  }
  next.timers.combo = Math.max(next.timers.combo, 160);
  return { state: next, status: "fired", command: createCombatCommand("attack-start", actorId, targetId, next.attack) };
}

export function requestParry(state, actorId, targetId = null) {
  const next = createCombatState(state);
  if (next.flags.dead || next.flags.burrowed || next.timers.stun > 0) return { state: next, status: "locked", command: null };
  if (next.cooldowns.parry > 0) return { state: next, status: "locked", command: null };
  next.timers.parry = 54;
  next.cooldowns.parry = 66;
  next.timers.combo = Math.max(next.timers.combo, 90);
  return { state: next, status: "fired", command: createCombatCommand("parry-start", actorId, targetId, { activeFrames: 54 }) };
}

export function requestDash(state, actorId, targetId = null) {
  const next = createCombatState(state);
  if (next.flags.dead || next.flags.burrowed || next.timers.stun > 0 || next.cooldowns.dash > 0) return { state: next, status: "locked", command: null };
  next.cooldowns.dash = 46;
  next.timers.dashInvulnerability = 26;
  next.timers.combo = Math.max(next.timers.combo, 85);
  next.combo.windowTag = "dash";
  next.timers.comboWindow = 85;
  return { state: next, status: "fired", command: createCombatCommand("dash", actorId, targetId, { invulnerabilityFrames: 26, comboWindowFrames: 85 }) };
}

export function calculateCombatDamage({ baseDamage = 0, attackMultiplier = 1, chargeLevel = 0, comboMultiplier = 1, armour = 0, shield = false, pierceGuard = false } = {}) {
  const charge = 1 + clamp(chargeLevel, 0, 1) * 0.75;
  const guard = shield && !pierceGuard ? 0.15 : 1;
  const mitigation = 1 / (1 + Math.max(0, armour) * 0.08);
  return Math.max(0, baseDamage * Math.max(0, attackMultiplier) * charge * Math.max(0, comboMultiplier) * guard * mitigation);
}
