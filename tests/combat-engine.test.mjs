import test from "node:test";
import assert from "node:assert/strict";
import {
  COMBAT_ENGINE_API, createCombatState, advanceCombatState, openCombatWindow,
  registerCombatHit, comboDamageMultiplier, previewPrimaryMove, requestPrimaryAttack,
  requestParry, requestDash, calculateCombatDamage
} from "../combat/engine.js";

test("combat state advances cooldowns and attack windows deterministically", () => {
  const initial = createCombatState({ cooldowns: { primary: 8 }, timers: { attack: 5, combo: 20 } });
  const next = advanceCombatState(initial, 3);
  assert.equal(next.tick, 3);
  assert.equal(next.cooldowns.primary, 5);
  assert.equal(next.timers.attack, 2);
  assert.equal(next.timers.combo, 17);
  assert.equal(COMBAT_ENGINE_API, "centi-combat/1");
});

test("combat ticks accumulate across successive state advances", () => {
  const first = advanceCombatState(createCombatState(), 3);
  const second = advanceCombatState(first, 4);
  const third = advanceCombatState(second, 5);
  assert.equal(first.tick, 3);
  assert.equal(second.tick, 7);
  assert.equal(third.tick, 12);
});

test("primary attacks emit data-only commands and progress the three-hit chain", () => {
  let state = createCombatState();
  const first = requestPrimaryAttack(state, 7, 8);
  assert.equal(first.status, "fired");
  assert.equal(first.state.attack.variant, "fang-slash");
  assert.equal(first.state.combo.step, 1);
  assert.equal(first.command.type, "attack-start");
  assert.equal(first.command.actorId, "7");
  assert.equal(first.command.targetId, "8");

  state = advanceCombatState(first.state, 19);
  const second = requestPrimaryAttack(state, 7, 8);
  assert.equal(second.state.attack.variant, "twin-rend");
  assert.equal(second.state.combo.step, 2);
  state = advanceCombatState(second.state, 23);
  const third = requestPrimaryAttack(state, 7, 8);
  assert.equal(third.state.attack.variant, "seismic-crusher");
  assert.equal(third.state.combo.step, 0);
});

test("parry and dash open their correct follow-up windows", () => {
  const parry = requestParry(createCombatState(), 1, 2);
  assert.equal(parry.status, "fired");
  assert.equal(parry.state.timers.parry, 54);
  const riposteState = openCombatWindow(parry.state, "parry", 90);
  assert.equal(previewPrimaryMove(riposteState).variant, "riposte");

  const dash = requestDash(createCombatState(), 1, 2);
  assert.equal(dash.state.timers.dashInvulnerability, 26);
  assert.equal(previewPrimaryMove(dash.state).variant, "lunge");
});

test("primary action buffers only inside the short recovery window", () => {
  const state = createCombatState({ timers: { attack: 12 } });
  const queued = requestPrimaryAttack(state, 1, 2, { chargeLevel: 0.6 });
  assert.equal(queued.status, "queued");
  assert.equal(queued.state.bufferedAction.chargeLevel, 0.6);
  const expired = advanceCombatState(queued.state, 21);
  assert.equal(expired.bufferedAction, null);
});

test("mounted, grappled, airborne and stunned states do not start ordinary attacks", () => {
  for (const state of [
    createCombatState({ flags: { mounted: true } }),
    createCombatState({ flags: { grappled: true } }),
    createCombatState({ flags: { airborne: true } }),
    createCombatState({ timers: { stun: 5 } }),
    createCombatState({ flags: { dead: true } })
  ]) assert.notEqual(requestPrimaryAttack(state, 1).status, "fired");
});

test("combo damage, charge, armour and guard mitigation compose predictably", () => {
  let state = createCombatState();
  state = registerCombatHit(state, "first", false);
  state = registerCombatHit(state, "second", true);
  assert.equal(comboDamageMultiplier(state), 1.06);
  const plain = calculateCombatDamage({ baseDamage: 20 });
  const guarded = calculateCombatDamage({ baseDamage: 20, shield: true });
  const pierced = calculateCombatDamage({ baseDamage: 20, shield: true, pierceGuard: true });
  const armoured = calculateCombatDamage({ baseDamage: 20, armour: 2 });
  assert.equal(guarded, plain * 0.15);
  assert.equal(pierced, plain);
  assert.ok(armoured < plain);
  assert.ok(state.adrenaline > 0);
});

test("confirmed hit count scales the next attack and finisher metadata", () => {
  const state = createCombatState({ combo:{ hits:3 } });
  const result = requestPrimaryAttack(state, 7, 8);
  assert.equal(result.command.data.damageMultiplier, 1.12);
  const finisherState = createCombatState({ combo:{ step:2, hits:3 }, timers:{ combo:90 } });
  const finisher = requestPrimaryAttack(finisherState, 7, 8);
  assert.equal(finisher.command.data.variant, "seismic-crusher");
  assert.equal(finisher.command.data.finisher, true);
});
