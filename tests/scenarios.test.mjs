import test from "node:test";
import assert from "node:assert/strict";
import {
  SCENARIO_SCHEMA_VERSION, FUSION_ARCHITECTURES, seededRandom,
  createFusionScenarioSuite, createFightCageScenarioSuite, createCustomGauntletScenario, validateScenario, exportScenario, importScenario, migrateScenario
} from "../core/scenarios.js";

test("fusion suite contains each architecture individually and all five together", () => {
  const suite = createFusionScenarioSuite(100);
  assert.equal(suite.length, 6);
  assert.deepEqual(suite.slice(0, 5).map(s => s.simulation.enabledFusionTopologies[0]), Object.keys(FUSION_ARCHITECTURES));
  assert.deepEqual(suite[5].simulation.enabledFusionTopologies, Object.keys(FUSION_ARCHITECTURES));
  for (const scenario of suite) assert.equal(validateScenario(scenario).valid, true);
});

test("fusion scenarios are compact and prefilled with mature compatible populations", () => {
  const suite = createFusionScenarioSuite();
  for (const scenario of suite) {
    assert.ok(scenario.world.width < 500 && scenario.world.height < 500);
    assert.ok(scenario.population.centipedes.length >= 20);
    for (const topology of scenario.simulation.enabledFusionTopologies) {
      const architecture = FUSION_ARCHITECTURES[topology];
      const cohort = scenario.population.centipedes.filter(a => a.traits.fusionArchitecture === architecture);
      assert.ok(cohort.length >= 2);
      assert.ok(cohort.every(a => a.age >= 900 && a.energy >= 0.82 && a.health >= 0.45 && a.traits.fusionAffinity >= 0.12));
    }
  }
});


test("fusion suite uses larger five-member cohorts with varied mature phenotypes", () => {
  const suite = createFusionScenarioSuite(442);
  for (const scenario of suite) {
    for (const topology of scenario.simulation.enabledFusionTopologies) {
      const cohort = scenario.population.centipedes.filter(a => a.traits.fusionArchitecture === FUSION_ARCHITECTURES[topology]);
      assert.ok(cohort.length >= 20);
      assert.ok(cohort.some(a => a.segments >= 12));
      assert.ok(new Set(cohort.map(a => a.traits.size)).size > 1);
      assert.ok(cohort.every(a => a.age >= 1500 && a.energy >= 1.25 && a.traits.fusionAffinity >= 0.8));
    }
  }
});

test("ultra-tiny fight cages are valid, combat-enabled, vision-enabled and fusion-disabled", () => {
  const suite = createFightCageScenarioSuite(551);
  assert.equal(suite.length, 7);
  assert.ok(suite.every(s => s.world.width <= 104 && s.world.height <= 72));
  assert.deepEqual(suite.map(s => [s.world.width, s.world.height]), [[48,36],[56,40],[64,46],[72,52],[72,52],[88,64],[104,72]]);
  assert.deepEqual(suite.map(s => s.population.centipedes.length), [2, 4, 12, 13, 20, 24, 32]);
  for (const scenario of suite) {
    assert.equal(validateScenario(scenario).valid, true, validateScenario(scenario).errors.join("; "));
    assert.equal(scenario.simulation.enabledSystems.combat, true);
    assert.equal(scenario.simulation.enabledSystems.vision, true);
    assert.equal(scenario.simulation.enabledSystems.fusion, false);
    assert.ok(scenario.tags.includes("no-background"));
    assert.ok(scenario.population.centipedes.every(a => a.traits.carnivory > 0.18 && a.traits.aggression > 0.8 && a.traits.defense >= 2.4 && a.traits.attack >= 1.35));
    assert.ok(scenario.population.centipedes.every(a => a.traits.speed <= 0.3 && a.traits.acceleration === 0.12));
    assert.ok(scenario.population.centipedes.every(a => a.segments >= 14 && a.age >= 4200 && a.energy >= 2.45));
    assert.deepEqual(scenario.observation.camera, { x: scenario.world.width / 2, y: scenario.world.height / 2, zoom: 1 });
  }
});


test("custom gauntlet generator applies configurable population, elder age, arena and combat traits", () => {
  const scenario = createCustomGauntletScenario({
    count: 16, age: 9000, size: 1.25, width: 112, height: 72,
    health: 1.6, speed: 0.3, defense: 4.1, attack: 1.8,
    acceleration: 0.09, teams: 4, seed: 161209
  });
  assert.equal(validateScenario(scenario).valid, true, validateScenario(scenario).errors.join("; "));
  assert.equal(scenario.population.centipedes.length, 16);
  assert.deepEqual([scenario.world.width, scenario.world.height], [112, 72]);
  assert.ok(scenario.tags.includes("gauntlet"));
  assert.ok(scenario.tags.includes("no-background"));
  assert.ok(scenario.population.centipedes.every(a => a.age >= 8460 && a.age <= 9540));
  assert.ok(scenario.population.centipedes.every(a => a.health === 1.6));
  assert.ok(scenario.population.centipedes.every(a => a.traits.size >= 1.1 && a.traits.size <= 1.4));
  assert.ok(scenario.population.centipedes.every(a => a.traits.speed >= 0.27 && a.traits.speed <= 0.33));
  assert.ok(scenario.population.centipedes.every(a => a.traits.defense >= 3.69 && a.traits.defense <= 4.51));
  assert.equal(scenario.simulation.enabledSystems.combat, true);
  assert.equal(scenario.simulation.enabledSystems.fusion, false);
});

test("default gauntlet generator supports the 32-body two-team duo setup", () => {
  const scenario = createCustomGauntletScenario({ count: 32, age: 9000, width: 64, height: 40, teams: 2, seed: 161209 });
  assert.equal(scenario.name, "Ultra-tiny · 32-elder duo gauntlet");
  assert.equal(scenario.population.centipedes.length, 32);
  assert.ok(scenario.population.centipedes.every(a => a.age >= 8460));
  assert.deepEqual([scenario.world.width, scenario.world.height], [64, 40]);
});

test("seeded random generator is repeatable", () => {
  const a = seededRandom(42), b = seededRandom(42);
  assert.deepEqual(Array.from({ length: 20 }, a), Array.from({ length: 20 }, b));
});

test("scenario export/import round-trips without data loss", () => {
  const scenario = createFusionScenarioSuite(123)[5];
  scenario.population.centipedes[0].traits.customGene = 0.314;
  scenario.population.centipedes[0].neural.nodes.push({ id: 1, kind: "input" }, { id: 2, kind: "output" });
  scenario.population.centipedes[0].neural.connections.push({ source: 1, destination: 2, weight: -0.77 });
  const imported = importScenario(exportScenario(scenario));
  assert.deepEqual(imported, scenario);
});

test("validation rejects malformed geometry, duplicate ids and invalid neural-ready entities", () => {
  const scenario = createFusionScenarioSuite()[0];
  scenario.world.landmasses[0].points[1] = [Infinity, 2];
  scenario.population.centipedes[1].id = scenario.population.centipedes[0].id;
  const result = validateScenario(scenario);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("finite")));
  assert.ok(result.errors.some(error => error.includes("duplicate")));
});

test("unsupported schema versions fail closed", () => {
  const scenario = createFusionScenarioSuite()[0];
  scenario.schemaVersion = SCENARIO_SCHEMA_VERSION + 1;
  assert.throws(() => migrateScenario(scenario), /No migration path/);
});

test("runtime saves validate, export and import complete snapshots", async () => {
  const { createRuntimeSave, exportRuntimeSave, importRuntimeSave } = await import("../core/scenarios.js");
  const snapshot = {
    world: { width: 320, height: 240, tick: 123, agents: [{ id: 1, x: 10, y: 20, traits: { fusionArchitecture: 0.9 } }] },
    habitat: { fields: [{ water: false }] },
    history: { samples: [{ tick: 120 }] },
    settings: { speed: 2 },
    camera: { x: 160, y: 120, zoom: 1 }
  };
  const save = createRuntimeSave(snapshot, { id: "test-save", name: "Fixture" });
  assert.deepEqual(importRuntimeSave(exportRuntimeSave(save)), save);
  assert.throws(() => importRuntimeSave({ ...save, version: 99 }), /Unsupported runtime save version/);
});

test("scenario heightmaps require a complete normalized elevation grid", () => {
  const scenario = createFusionScenarioSuite()[0];
  scenario.world.terrain.heightmap = { width: 2, height: 2, data: [0, 0.4, 0.8, 1] };
  assert.equal(validateScenario(scenario).valid, true);
  scenario.world.terrain.heightmap.data.pop();
  const result = validateScenario(scenario);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("heightmap")));
});

test("innovation ledger mappings survive snapshot and restore", async () => {
  const { createInnovationLedger } = await import("../organisms/neural.js");
  const ledger = createInnovationLedger({ nextNodeId: 10, nextInnovation: 20 });
  const innovation = ledger.connection(2, 7);
  const split = ledger.split({ source: 2, destination: 7, innovation });
  const restored = createInnovationLedger(ledger.snapshot());
  assert.equal(restored.connection(2, 7), innovation);
  assert.deepEqual(restored.split({ source: 2, destination: 7, innovation }), split);
  assert.equal(restored.nextNodeId, ledger.nextNodeId);
  assert.equal(restored.nextInnovation, ledger.nextInnovation);
});

test("each generated fusion scenario reaches its real fusion implementation", async () => {
  const fusion = await import("../organisms/fusion.js");
  const suite = createFusionScenarioSuite(77);
  const updateByTopology = {
    "1A-parallel": fusion.updateParallelFusion,
    "1B-shared-trunk": fusion.updateSharedTrunkFusion,
    "2C-hierarchical": fusion.updateHierarchicalFusion,
    "4C-serial": fusion.updateSerialFusion,
    "7C-modular": fusion.updateModularFusion
  };
  for (const scenario of suite.slice(0, 5)) {
    const topology = scenario.simulation.enabledFusionTopologies[0];
    const agents = scenario.population.centipedes.map(agent => ({
      ...agent,
      traits: { ...agent.traits },
      segmentTrail: [{ x: agent.x, y: agent.y }, { x: agent.x - 8, y: agent.y }],
      bodySegments: [{ x: agent.x, y: agent.y }, { x: agent.x - 4, y: agent.y }],
      segmentAges: [...agent.segmentAges]
    }));
    const simulation = { width: scenario.world.width, height: scenario.world.height, agents, tick: 0, fusions: [], nextFusionId: 1 };
    const update = updateByTopology[topology];
    for (let tick = 0; tick < 150 && !simulation.fusions.some(item => item.topology === topology); tick++) {
      simulation.tick = tick;
      update(simulation, 1, { contactTicks: 2, minContactTicks: 1, contactDistance: 20, maxHeadingDifference: 1.2 });
      if (topology === "1B-shared-trunk") fusion.updateSharedTrunkGeometry(simulation);
    }
    assert.ok(simulation.fusions.some(item => item.topology === topology), `${topology} preset must form a fusion in the live system`);
  }
});

test("scenario validation rejects neural connections to missing nodes", () => {
  const scenario = createFusionScenarioSuite()[0];
  scenario.population.centipedes[0].neural.connections.push({ source: 1, destination: 99, weight: 0.5 });
  const result = validateScenario(scenario);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("neural connection")));
});

test("mixed fusion stress scenario forms all five topologies in one simulation", async () => {
  const fusion = await import("../organisms/fusion.js");
  const scenario = createFusionScenarioSuite(88)[5];
  const agents = scenario.population.centipedes.map(agent => ({
    ...agent,
    traits: { ...agent.traits },
    segmentTrail: [{ x: agent.x, y: agent.y }, { x: agent.x - 8, y: agent.y }],
    bodySegments: [{ x: agent.x, y: agent.y }, { x: agent.x - 4, y: agent.y }],
    segmentAges: [...agent.segmentAges]
  }));
  const simulation = { width: scenario.world.width, height: scenario.world.height, agents, tick: 0, fusions: [], nextFusionId: 1 };
  for (let tick = 0; tick < 180; tick++) {
    simulation.tick = tick;
    fusion.updateParallelFusion(simulation, 1, { contactTicks: 60, contactDistance: 20 });
    fusion.updateSharedTrunkFusion(simulation, 1, { contactTicks: 60, contactDistance: 20 });
    fusion.updateHierarchicalFusion(simulation, 1, { contactTicks: 60, minContactTicks: 1, contactDistance: 20 });
    fusion.updateSerialFusion(simulation, 1, { contactTicks: 60, minContactTicks: 1, contactDistance: 20 });
    fusion.updateModularFusion(simulation, 1, { contactTicks: 60, minContactTicks: 1, contactDistance: 20 });
    fusion.updateSharedTrunkGeometry(simulation);
  }
  for (const topology of scenario.simulation.enabledFusionTopologies) {
    assert.ok(simulation.fusions.some(item => item.topology === topology), `mixed scenario must form ${topology}`);
  }
});


test("scenario plant populations preserve genomes, branch geometry and runtime placement", () => {
  const scenario = createFusionScenarioSuite(901)[0];
  scenario.population.plants = [{
    id: 41, x: 120, y: 90, age: 240, energy: 0.9, health: 1,
    genome: { traits: { growth: 0.7, branching: 0.8 } },
    nodes: [
      { id: 0, parent: null, x: 0, y: 0, length: 2, angle: -Math.PI / 2, age: 240, order: 0 },
      { id: 1, parent: 0, x: 3, y: -4, length: 5, angle: -0.9, age: 180, order: 1 }
    ],
    nextNodeId: 2
  }];
  assert.equal(validateScenario(scenario).valid, true);
  assert.deepEqual(importScenario(exportScenario(scenario)).population.plants, scenario.population.plants);
});

test("scenario validation rejects plants outside the world and malformed branch nodes", () => {
  const scenario = createFusionScenarioSuite(902)[0];
  scenario.population.plants = [{ id: 1, x: 999, y: 20, nodes: [{ id: "bad", x: 0, y: 0 }] }];
  const result = validateScenario(scenario);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("outside the world")));
  assert.ok(result.errors.some(error => error.includes("branch nodes")));
});


test("runtime world normalization upgrades older saves with missing fusion telemetry", async () => {
  const { ensureRuntimeWorldShape } = await import("../core/scenarios.js");
  const world = { agents: [{ id: 1 }], tick: 12 };
  assert.equal(ensureRuntimeWorldShape(world), world);
  assert.deepEqual(world.fusions, []);
  assert.deepEqual(world.fusionEvents, []);
  assert.equal(world.nextFusionId, 1);
  for (const key of ["fusionContacts1A", "fusionContacts1B", "fusionContacts2C", "fusionContacts4C", "fusionContacts7C"]) {
    assert.deepEqual(world[key], {});
  }
});

test("runtime world normalization preserves existing fusion state and rejects corrupt shapes", async () => {
  const { ensureRuntimeWorldShape } = await import("../core/scenarios.js");
  const world = { agents: [], fusions: [{ id: 4 }], fusionEvents: [{ id: 8 }], fusionContacts1A: { "1:2": { ticks: 5 } } };
  ensureRuntimeWorldShape(world);
  assert.equal(world.nextFusionId, 5);
  assert.equal(world.fusionEvents.length, 1);
  assert.equal(world.fusionContacts1A["1:2"].ticks, 5);
  assert.throws(() => ensureRuntimeWorldShape({ agents: [], fusions: {} }), /fusions must be an array/);
  assert.throws(() => ensureRuntimeWorldShape({}), /agents array/);
});

test("gauntlet starts dispersed with real locomotion and non-duplicated body scaling", () => {
  const scenario = createCustomGauntletScenario({ count: 16, width: 48, height: 32, size: 2.3, seed: 161209 });
  const agents = scenario.population.centipedes;
  assert.ok(agents.every(a => Number.isFinite(a.vx) && Number.isFinite(a.vy) && Math.hypot(a.vx, a.vy) > 0.01));
  assert.ok(agents.every(a => a.massScale === 1));
  assert.equal(new Set(agents.map(a => a.gauntletTeam)).size, 2);
  assert.ok(new Set(agents.map(a => Math.round(a.x)+":"+Math.round(a.y))).size > 12);
});
test("gauntlet fruit stations occupy four corners and centre and grant a five-second double buff after eating", async () => {
  const { createGauntletFruitSources, updateGauntletFruit, gauntletBehaviour } = await import("../organisms/gauntlet.js");
  const sources = createGauntletFruitSources(500, 300);
  assert.equal(sources.length, 5);
  assert.equal(sources[4].id,"centre");
  assert.deepEqual([sources[4].x,sources[4].y,sources[4].readyAt,sources[4].consumed],[250,150,0,0]);
  assert.equal(sources[4].radius,6);
  const agent = { id:1, x:sources[0].x, y:sources[0].y, radius:3, massScale:1, gauntletTeam:0, vx:1, vy:0, dead:false };
  const world = { tick:0, agents:[agent], combatEvents:[] };
  for(let tick=0;tick<=100;tick++){world.tick=tick;updateGauntletFruit(world,sources)}
  assert.equal(agent.speedBoostTicks,100);
  assert.equal(agent.attackBoostTicks,100);
  assert.equal(sources[0].readyAt,300);
  assert.equal(sources[0].consumed,1);
  const rival = { id:2, x:agent.x+30, y:agent.y, gauntletTeam:1, dead:false };
  assert.equal(gauntletBehaviour(agent,[agent,rival],sources,101).thrust,1.5);
});

test("fruit buff doubles the configured movement speed without changing the base speed cap", async () => {
  const { stepWorld } = await import("../core/simulation.js");
  const makeWorld = boosted => ({
    width:1000,height:1000,tick:0,deaths:0,energySpent:{},
    agents:[{id:1,x:200,y:200,vx:.5,vy:0,energy:2,age:100,health:1,kind:"centipede",segments:8,traits:{speed:.5,metabolism:1},...(boosted?{speedBoostTicks:100}:{})}]
  });
  const normal=makeWorld(false),boosted=makeWorld(true);
  stepWorld(normal,1,{perception:0,separation:0,alignment:0,cohesion:0,separationForce:0,maxSpeed:1,reproduction:false});
  stepWorld(boosted,1,{perception:0,separation:0,alignment:0,cohesion:0,separationForce:0,maxSpeed:1,reproduction:false});
  const normalSpeed=Math.hypot(normal.agents[0].vx,normal.agents[0].vy);
  const boostedSpeed=Math.hypot(boosted.agents[0].vx,boosted.agents[0].vy);
  assert.ok(Math.abs(boostedSpeed/normalSpeed-2)<1e-9);
});


test("gauntlet fruit requires five seconds of uninterrupted head contact and respawns ten seconds after eating", async () => {
  const { createGauntletFruitSources, updateGauntletFruit } = await import("../organisms/gauntlet.js");
  const sources = createGauntletFruitSources(500, 300), source = sources[0];
  const agent = { id: 1, x: source.x, y: source.y, radius: 3, massScale: 1, energy: 1, dead: false };
  const world = { tick: 0, agents: [agent], combatEvents: [] };
  assert.equal(updateGauntletFruit(world, sources), 0);
  for (let tick = 1; tick < 100; tick++) { world.tick = tick; updateGauntletFruit(world, sources); }
  assert.equal(agent.speedBoostTicks, undefined);
  world.tick = 100; assert.equal(updateGauntletFruit(world, sources), 1);
  assert.equal(agent.speedBoostTicks, 100);
  assert.equal(source.readyAt, 300);
  assert.equal(source.consumed, 1);
  world.tick = 299; updateGauntletFruit(world, sources);
  assert.equal(source.eaterId, null);
  world.tick = 300; updateGauntletFruit(world, sources);
  assert.equal(source.eaterId, 1);
});

test("combat interrupts fruit eating and resets the full five-second timer", async () => {
  const { createGauntletFruitSources, updateGauntletFruit } = await import("../organisms/gauntlet.js");
  const sources = createGauntletFruitSources(500, 300), source = sources[4];
  const agent = { id: 7, x: source.x, y: source.y, radius: 3, massScale: 1, dead: false };
  const world = { tick: 0, agents: [agent], combatEvents: [] };
  for (let tick = 0; tick < 60; tick++) { world.tick = tick; updateGauntletFruit(world, sources); }
  assert.equal(source.eatingTicks, 59);
  world.tick = 60; world.combatEvents = [{ tick: 60, attackerId: 7, targetId: 8 }];
  updateGauntletFruit(world, sources);
  assert.equal(source.eaterId, null);
  assert.equal(source.eatingTicks, 0);
  assert.equal(agent.fruitEatingTicks, 0);
  world.tick = 61; world.combatEvents = [];
  updateGauntletFruit(world, sources);
  assert.equal(source.eaterId, 7);
  assert.equal(source.eatingTicks, 0);
});


test("startup gauntlet uses quarter-area arena and 16 coordinated duos", async () => {
  const scenario = createCustomGauntletScenario({count:32,age:9000,size:1.15,lengthMultiplier:2,width:64,height:40,health:2.8,speed:.25,defense:6.8,attack:1.5,acceleration:.12,teams:2,seed:161209});
  assert.equal(scenario.world.width,64);
  assert.equal(scenario.world.height,40);
  assert.equal(scenario.population.centipedes.length,32);
  assert.equal(new Set(scenario.population.centipedes.map(a=>a.gauntletDuo)).size,16);
  assert.deepEqual([...new Set(scenario.population.centipedes.map(a=>a.gauntletTeam))].sort(),[0,1]);
  for (const a of scenario.population.centipedes) {
    const partner=scenario.population.centipedes.find(b=>b.id===a.gauntletPartnerId);
    assert.ok(partner);
    assert.equal(partner.gauntletDuo,a.gauntletDuo);
    assert.equal(partner.gauntletTeam,a.gauntletTeam);
    assert.notEqual(partner.id,a.id);
  }
});
