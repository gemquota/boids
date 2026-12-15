import test from "node:test";
import assert from "node:assert/strict";
import { updateCombat, MEAT_CHUNK_PHASE_DURATIONS, initMeatChunkState, activateCarnivoryGene } from "../organisms/predation.js";
import { updatePlantCollisionsAndRustle, updateCentipedeFootprints, addHumusPatch, updateHumusPatches } from "../organisms/flora_physics.js";
import {
  resolveAllBodyWallCollisions,
  updateFluidAndTerrainPhysics,
  dropFruitPod,
  updateFallenFruits,
  updateMeatChunkAndCarcassCollisions,
  spawnTremor,
  updateTremors,
  updatePreCollisionFeelers,
  shearParasitesOnObstacles
} from "../organisms/physics_interactions.js";
import { createEnvironment } from "../organisms/environment.js";

test("meat chunks progress through fresh -> spoiled -> brown -> disintegrate into detritus", () => {
  let disintegratedCount = 0;
  const chunk = initMeatChunkState({ id: 1, x: 50, y: 50, vx: 0, vy: 0, mass: 0.08, radius: 3, age: 0 });
  assert.equal(chunk.stage, "fresh");
  assert.equal(chunk.phaseDuration, MEAT_CHUNK_PHASE_DURATIONS.fresh);
  const world = { width: 200, height: 200, agents: [], tick: 1, meatChunks: [chunk], detritus: 0 };

  updateCombat(world, MEAT_CHUNK_PHASE_DURATIONS.fresh + 1, {
    random: () => 0.9,
    onChunkDisintegrate: () => { disintegratedCount++; }
  });
  assert.equal(world.meatChunks.length, 1);
  assert.equal(world.meatChunks[0].stage, "spoiled");

  updateCombat(world, MEAT_CHUNK_PHASE_DURATIONS.spoiled + 1, {
    random: () => 0.9,
    onChunkDisintegrate: () => { disintegratedCount++; }
  });
  assert.equal(world.meatChunks.length, 1);
  assert.equal(world.meatChunks[0].stage, "brown");

  updateCombat(world, MEAT_CHUNK_PHASE_DURATIONS.brown + 2, {
    random: () => 0.9,
    onChunkDisintegrate: () => { disintegratedCount++; }
  });
  assert.equal(world.meatChunks.length, 0);
  assert.equal(disintegratedCount, 1);
  assert.ok(world.detritus > 0.05);
});

test("eating a meat chunk can activate the carnivory gene on a herbivore", () => {
  const herbivore = {
    id: 1,
    kind: "centipede",
    x: 40,
    y: 40,
    vx: 0,
    vy: 0,
    energy: 0.6,
    health: 1,
    mass: 1,
    baseMass: 1,
    massScale: 1,
    radius: 4,
    dead: false,
    traits: { carnivory: 0, aggression: 0.15, attack: 0.5, defense: 1, attackSpeed: 1, tracking: 1, speed: 1, size: 1, metabolism: 1 }
  };
  const world = {
    width: 200,
    height: 200,
    tick: 10,
    agents: [herbivore],
    meatChunks: [{ id: 1, x: 40, y: 40, vx: 0, vy: 0, mass: 0.12, radius: 3, age: 0 }]
  };
  updateCombat(world, 1, { random: () => 0.05 });
  assert.ok(herbivore.traits.carnivory >= 0.28);
  assert.equal(world.carnivoryActivations, 1);
  assert.equal(activateCarnivoryGene(herbivore, world, () => 0.5), false);
});

test("flora collisions rustle canopies, stamp footprints, and release humus nutrients", () => {
  const habitat = createEnvironment(400, 400, 17);
  const plant = { id: 1, x: 100, y: 100, guild: "lantern-canopy", traits: { leafSize: 0.9, canopyHeight: 1.0, pigment: 148 }, nodes: [{ id: 0, x: 0, y: 0, fruit: { food: 0.3, energy: 4 } }] };
  const agent = { id: 1, x: 108, y: 100, vx: -1.4, vy: 0.1, radius: 4, massScale: 1, mass: 2, dead: false, bodySegments: [{ x: 108, y: 100 }, { x: 114, y: 100 }, { x: 120, y: 100 }] };
  const world = { width: 400, height: 400, tick: 20, agents: [agent] };
  let dropped = 0;

  const rustled = updatePlantCollisionsAndRustle([agent], [plant], null, world, 1, {
    plantScale: 1.8,
    gridNearby: () => [plant],
    worldW: 400,
    worldH: 400,
    onDropFruit: (p, nd, vx, vy) => {
      if (dropFruitPod(world, p, nd, vx, vy, 1.8)) dropped++;
    }
  });
  assert.ok(rustled >= 1);
  assert.ok(Math.hypot(plant.rustleVx || 0, plant.rustleVy || 0) > 0);
  assert.ok(dropped >= 0);

  agent.vx = 1.4; agent.vy = 0.2;
  for (let i = 0; i < 6; i++) updateCentipedeFootprints(world, habitat, 1);
  assert.ok((world.footprints?.length || 0) > 0);

  addHumusPatch(world, 100, 100, { radius: 20, richness: 0.8, maxLife: 60 });
  let released = 0;
  updateHumusPatches(world, 25, () => { released++; });
  assert.ok(released >= 1);
});

test("wall collisions, meat repulsion, fallen fruits, tremors, feelers, and parasite scrape-off stay finite", () => {
  const habitat = createEnvironment(300, 300, 23);
  const a = { id: 1, x: 1, y: 150, vx: -1.2, vy: 0, radius: 5, massScale: 1, mass: 2, dead: false, traits: { perception: 1 }, bodySegments: [{ x: 1, y: 150 }, { x: 8, y: 150 }, { x: 15, y: 150 }] };
  const world = {
    width: 300,
    height: 300,
    tick: 5,
    agents: [a],
    meatChunks: [
      { id: 1, x: 100, y: 100, vx: 0, vy: 0, radius: 4, mass: 0.05 },
      { id: 2, x: 102, y: 100, vx: 0, vy: 0, radius: 4, mass: 0.05 }
    ],
    attachments: [{ hostId: 1, guestId: 99, energy: 0.3 }]
  };

  const hits = resolveAllBodyWallCollisions([a], null, 300, 300, 1, 5, world);
  assert.ok(hits >= 1);
  assert.ok(a.x >= 5 && a.vx > 0);

  const detached = shearParasitesOnObstacles(world, [], 1);
  assert.equal(detached, 1);
  assert.equal(world.attachments.length, 0);

  const interactions = updateMeatChunkAndCarcassCollisions(world, [], null, 1);
  assert.ok(interactions >= 1);
  assert.ok(world.meatChunks[1].x > world.meatChunks[0].x);

  const plant = { id: 1, x: 150, y: 150, traits: { pigment: 50 }, nodes: [{ id: 0, x: 0, y: 0, fruit: { food: 0.3, energy: 4 } }] };
  const pod = dropFruitPod(world, plant, plant.nodes[0], 0.2, 0, 1.8);
  assert.ok(pod);
  spawnTremor(world, 140, 150, 1.2, 60, 12);
  updateTremors(world, [a], [plant], 1);
  updateFluidAndTerrainPhysics([a], habitat, world, 1);
  updateFallenFruits(world, habitat, [plant], null, 1);
  updatePreCollisionFeelers([a], [plant], null, null, null, 300, 300);
  assert.ok(Number.isFinite(a.feelerTurn));
});
