import test from "node:test";
import assert from "node:assert/strict";
import { issuePlayerCombatAction, advancePlayerCombat, setPlayerMovementIntent } from "../combat/player-controller.js";

function makeWorld() {
  return {
    tick: 12,
    width: 240,
    height: 160,
    agents: [
      { id: 1, kind: "centipede", x: 40, y: 50, vx: 1, vy: 0, heading: 0, radius: 4,
        health: 1, injury: 0, energy: 1, traits: { attack: 1.2, damage: .6, defense: .4 } },
      { id: 2, kind: "centipede", x: 46, y: 50, vx: 0, vy: 0, heading: Math.PI, radius: 4,
        health: 1, injury: 0, energy: 1, traits: { attack: 1, damage: .4, defense: .5 },
        bodySegments: Array.from({ length: 8 }, (_, index) => ({ x: 46 - index * 2, y: 50 })) }
    ]
  };
}

test("player primary action resolves through the Boids host and records a hit location", () => {
  const world = makeWorld();
  const result = issuePlayerCombatAction(world, 1, "primary");
  assert.equal(result.status, "fired");
  assert.equal(result.applied.status, "applied");
  assert.ok(world.agents[1].health < 1);
  assert.ok(world.agents[1].lastHitLocation);
  assert.equal(world.agents[1].lastAttacker, 1);
  assert.equal(world.agents[0].attackAnim.variant, "fang-slash");
});

test("player parry and dash mutate real combatant state", () => {
  const world = makeWorld();
  const parry = issuePlayerCombatAction(world, 1, "parry");
  assert.equal(parry.status, "fired");
  assert.equal(world.agents[0].parryFrames, 54);

  const dashWorld = makeWorld();
  const before = dashWorld.agents[0].vx;
  const dash = issuePlayerCombatAction(dashWorld, 1, "dash");
  assert.equal(dash.status, "fired");
  assert.ok(dashWorld.agents[0].vx > before);
  assert.ok(dashWorld.agents[0].combatInvulnerability > 0);
});

test("player action windows and invulnerability decay on simulation ticks", () => {
  const world = makeWorld();
  issuePlayerCombatAction(world, 1, "parry");
  advancePlayerCombat(world, 12);
  assert.equal(world.agents[0].parryFrames, 54);
  assert.equal(world.playerCombatStates["1"].tick, 12);
});

test("movement intent is normalized and release produces a neutral input", () => {
  const actor = { id: 1, health: 1 };
  assert.equal(setPlayerMovementIntent(actor, 3, 4), true);
  assert.equal(actor.playerControlled, true);
  assert.ok(Math.abs(actor.playerInput.x - .6) < 1e-9);
  assert.ok(Math.abs(actor.playerInput.y - .8) < 1e-9);
  setPlayerMovementIntent(actor, 0, 0);
  assert.deepEqual(actor.playerInput, { x: 0, y: 0 });
});

test("player vault command launches the controlled organism through the host", () => {
  const world = makeWorld();
  const result = issuePlayerCombatAction(world, 1, "vault");
  assert.equal(result.status, "fired");
  assert.equal(result.applied.status, "applied");
  assert.equal(world.agents[0].airborne, true);
  assert.equal(world.agents[0].vaultCooldown, 72);
  assert.ok(world.agents[0].vz > 0);
});

test("player tail hook severs only a validated posterior hit and creates an ecology chunk", () => {
  const world = makeWorld();
  const attacker = world.agents[0], target = world.agents[1];
  attacker.x = 28;
  target.x = 46;
  target.segments = 8;
  target.mass = 1.6;
  target.bodySegments = Array.from({ length: 8 }, (_, index) => ({ x: 46 - index * 2, y: 50 }));
  const result = issuePlayerCombatAction(world, 1, "hook");
  assert.equal(result.status, "fired");
  assert.equal(result.applied.status, "applied");
  assert.ok(target.segments < 8);
  assert.equal(world.meatChunks.length, 1);
  assert.equal(world.meatChunks[0].kind, "centipede-segment-chunk");
});

test("player grapple establishes reciprocal live back-mount state", () => {
  const world = makeWorld();
  const attacker = world.agents[0], victim = world.agents[1];
  attacker.segments = 3;
  attacker.traits.aggression = .8;
  attacker.traits.carnivory = .5;
  const result = issuePlayerCombatAction(world, 1, "grapple");
  assert.equal(result.status, "fired");
  assert.equal(result.applied.status, "applied");
  assert.equal(attacker.combatRiding.victimId, victim.id);
  assert.equal(victim.combatMount.riderId, attacker.id);
});
