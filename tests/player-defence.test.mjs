import test from "node:test";
import assert from "node:assert/strict";
import { updateCombat } from "../organisms/predation.js";
import { issuePlayerCombatAction } from "../combat/player-controller.js";
import { previewPrimaryMove } from "../combat/engine.js";

function makeWorld(defence) {
  return {
    tick: 10, width: 100, height: 100,
    agents: [
      { id: 1, kind: "centipede", x: 10, y: 10, vx: 1, vy: 0, radius: 2, mass: 1,
        health: 1, injury: 0, attackCooldown: 0,
        traits: { carnivory: .5, attack: 1, damage: .5, defense: .2, aggression: .2 },
        senses: [{ visible: true, targetId: 2 }] },
      { id: 2, kind: "centipede", x: 13, y: 10, vx: -1, vy: 0, radius: 2, mass: 1,
        health: 1, injury: 0, attackCooldown: 0, traits: { carnivory: 0, attack: 1, damage: .4, defense: .4 },
        senses: [], ...defence }
    ]
  };
}

test("an active player parry cancels a live predation strike and stuns the attacker", () => {
  const world = makeWorld();
  issuePlayerCombatAction(world, 2, "parry");
  updateCombat(world, 1, { random: () => .99 });
  assert.equal(world.agents[1].health, 1);
  assert.equal(world.agents[1].parryFrames, 0);
  assert.ok(world.agents[0].combatStun > 0);
  assert.equal(world.combatEvents.at(-1).type, "PARRY");
  assert.equal(previewPrimaryMove(world.playerCombatStates["2"]).variant, "riposte");
});

test("dash invulnerability makes live predation miss without damage", () => {
  const world = makeWorld({ combatInvulnerability: 12 });
  updateCombat(world, 1, { random: () => .99 });
  assert.equal(world.agents[1].health, 1);
  assert.equal(world.agents[1].dodgeSuccesses, 1);
  assert.equal(world.combatEvents.at(-1).type, "DODGE");
});


test("an autonomous centipede can parry a sensed incoming strike using defence", () => {
  const world = makeWorld({ traits: { carnivory: 0, attack: 1, damage: .4, defense: 1.8, maneuverability: .2 } });
  world.agents[1].id = 4;
  world.agents[0].senses[0].targetId = 4;
  world.agents[1].senses = [{ visible: true, targetId: 1 }];
  updateCombat(world, 1, { random: () => .99 });
  assert.equal(world.agents[1].health, 1);
  assert.equal(world.agents[1].parrySuccesses, 1);
  assert.ok(world.agents[0].combatStun > 0);
  assert.equal(world.agents[1].aiDefenceChoice, "parry");
});

test("an autonomous centipede can evade an incoming strike with manoeuvrability", () => {
  const world = makeWorld({ traits: { carnivory: 0, attack: 1, damage: .4, defense: .2, maneuverability: 2.4 } });
  world.agents[1].id = 5;
  world.agents[0].senses[0].targetId = 5;
  world.agents[1].senses = [{ visible: true, targetId: 1 }];
  const before = world.agents[1].vx;
  updateCombat(world, 1, { random: () => .99 });
  assert.equal(world.agents[1].health, 1);
  assert.equal(world.agents[1].dodgeSuccesses, 1);
  assert.notEqual(world.agents[1].vx, before);
  assert.equal(world.agents[1].aiDefenceChoice, "dash");
});

test("player-controlled fighters never receive autonomous defence input", () => {
  const world = makeWorld({ playerControlled: true, traits: { carnivory: 0, attack: 1, damage: .4, defense: 2.5, maneuverability: 2.5 } });
  world.agents[1].senses = [{ visible: true, targetId: 1 }];
  updateCombat(world, 1, { random: () => 0 });
  assert.ok(world.agents[1].health < 1, "the player still receives the ordinary hit");
  assert.equal(world.agents[1].parrySuccesses || 0, 0);
  assert.equal(world.agents[1].dodgeSuccesses || 0, 0);
  assert.equal(world.agents[1].aiDefenceChoice, undefined);
});


test("a successful autonomous parry opens one empowered riposte and then consumes it", () => {
  const world = makeWorld({ traits: { carnivory: 0, attack: 1, damage: .4, defense: 1.8, maneuverability: .2 } });
  world.agents[1].id = 4;
  world.agents[0].senses[0].targetId = 4;
  world.agents[1].senses = [{ visible: true, targetId: 1 }];
  updateCombat(world, 1, { random: () => .99 });
  const defender = world.agents[1], attacker = world.agents[0];
  assert.ok(defender.parryRiposteUntilTick > world.tick);
  attacker.combatStun = 0;
  attacker.attackCooldown = 100;
  defender.attackCooldown = 0;
  defender.traits.carnivory = .8;
  defender.x = 13; defender.y = 10;
  attacker.x = 10; attacker.y = 10;
  updateCombat(world, 1, { random: () => .99 });
  assert.equal(defender.parryRiposteUntilTick, 0);
  assert.ok(world.combatEvents.some(event => event.type === "RIPOSTE"));
});

test("a stunned attacker cannot resolve a contact strike", () => {
  const world = makeWorld({ combatStun: 10 });
  world.agents[0].combatStun = 10;
  const health = world.agents[1].health;
  updateCombat(world, 1, { random: () => .99 });
  assert.equal(world.agents[1].health, health);
});


test("a stunned pouncer cannot launch a vault or initiate a clinch", () => {
  const world = makeWorld({ combatStun: 12, traits: { carnivory: .5, attack: 1, damage: .5, defense: .2, aggression: .9, pounce: .9 } });
  world.agents[0].combatStun = 12;
  world.agents[0].traits.pounce = .9;
  world.agents[0].traits.aggression = .9;
  world.agents[0].segments = 6;
  world.agents[0].vaultCooldown = 0;
  updateCombat(world, 1, { random: () => 0 });
  assert.equal(world.agents[0].airborne, undefined);
  assert.equal(world.agents[0].combatRiding, undefined);
  assert.equal(world.agents[1].combatMount, undefined);
});

test("a target-specific parry does not block a different attacker", () => {
  const world = makeWorld({ parryFrames:10, parryTargetId:99 });
  updateCombat(world, 1, { random:() => .99 });
  assert.ok(world.agents[1].health < 1);
  assert.equal(world.agents[1].parrySuccesses || 0, 0);
});
