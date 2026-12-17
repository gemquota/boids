/**
 * Explicit opt-in host adapter for the Centipede combat kernel.
 * Keeps combat bookkeeping outside organism objects; host applies returned snapshots.
 */
import {
  createCombatState, beginCombatMove, advanceCombatState,
  evaluateMeleeHit, applyCombatDamage, resolveParry
} from "./centipede-combat.js";
import { buildGroundedLegTargets } from "./centipede-locomotion.js";

export function createCentipedeCombatAdapter({ parryWindow = 54, riposteWindow = 125 } = {}) {
  const combatStates = new Map();
  const footStates = new Map();

  const stateFor = id => {
    const key = String(id);
    if (!combatStates.has(key)) combatStates.set(key, createCombatState());
    return combatStates.get(key);
  };

  return {
    api: "boids-centipede-adapter/1",

    getState(id) {
      return { ...stateFor(id) };
    },

    beginMove(organism, moveName, tick, options = {}) {
      if (!organism || organism.id == null) throw new TypeError("Organism id is required");
      const key = String(organism.id);
      const next = beginCombatMove(stateFor(key), moveName, tick, { ...options, actorId: key });
      if (!next) return null;
      combatStates.set(key, next);
      return { ...next, action: { ...next.action, hitIds: [...next.action.hitIds] } };
    },

    advance(id, ticks = 1) {
      const key = String(id);
      const next = advanceCombatState(stateFor(key), ticks);
      combatStates.set(key, next);
      return { ...next };
    },

    tryHit(attacker, target, tick, options = {}) {
      if (!attacker || !target || attacker.id == null || target.id == null) return { hit: false, reason: "invalid-combatant" };
      const key = String(attacker.id);
      const state = stateFor(key);
      if (!state.action) return { hit: false, reason: "no-active-action" };
      const result = evaluateMeleeHit(attacker, target, state.action, tick);
      if (!result.hit) return result;
      const action = { ...state.action, hitIds: result.hitIds };
      combatStates.set(key, { ...state, action });
      const damage = applyCombatDamage(target, action, {
        combo: state.combo,
        segmentIndex: options.segmentIndex,
        allowSever: options.allowSever === true,
        minimumSeverIndex: options.minimumSeverIndex
      });
      combatStates.set(key, {
        ...combatStates.get(key),
        combo: Math.min(10, state.combo + 1),
        comboTimer: options.comboWindow ?? 95,
        lastHitTick: Math.floor(tick)
      });
      return { ...result, damage, attackerState: { ...combatStates.get(key), action: { ...combatStates.get(key).action, hitIds: [...combatStates.get(key).action.hitIds] } } };
    },

    parry(defender, attacker, tick) {
      return resolveParry({ defender, attacker, tick, parryWindow, riposteWindow });
    },

    groundFeet(organism, tick, terrainSampler, options = {}) {
      if (!organism || organism.id == null) throw new TypeError("Organism id is required");
      const key = String(organism.id);
      const previous = footStates.get(key) || [];
      const segments = Array.isArray(organism.segments) ? organism.segments : [];
      const feet = buildGroundedLegTargets({
        segments, tick, sampleTerrain: terrainSampler, previousFeet: previous,
        gaitFrequency: options.gaitFrequency ?? 0.035,
        strideLength: options.strideLength ?? 1,
        legLength: options.legLength ?? 1,
        lateralOffset: options.lateralOffset ?? 0.8,
        liftHeight: options.liftHeight ?? 0.3
      });
      footStates.set(key, feet);
      return feet;
    },

    forget(id) {
      const key = String(id);
      combatStates.delete(key);
      footStates.delete(key);
    },

    clear() {
      combatStates.clear();
      footStates.clear();
    }
  };
}
