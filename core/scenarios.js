export const SCENARIO_SCHEMA_VERSION = 1;
export const SCENARIO_KIND = "boids-scenario";
export const FUSION_ARCHITECTURES = Object.freeze({
  "1A-parallel": 0.15,
  "1B-shared-trunk": 0.5,
  "2C-hierarchical": 0.78,
  "4C-serial": 0.9,
  "7C-modular": 0.97
});

const clone = value => structuredClone(value);
const finite = value => typeof value === "number" && Number.isFinite(value);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function seededRandom(seed = 1) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function makeCentipede(id, x, y, architecture, overrides = {}) {
  return {
    id, kind: "centipede", x, y, vx: 0, vy: 0,
    age: 1800, energy: 1.8, health: 1, dead: false,
    segments: 6, segmentAges: Array(6).fill(1200),
    juvenileScale: 1, massScale: 1, mass: 1, baseMass: 1, radius: 2,
    traits: {
      maturity: 1, fusionAffinity: 1, coordination: 1,
      fusionArchitecture: architecture, size: 1, speed: 0.5,
      metabolism: 0.5, fertility: 0.5
    },
    genome: "",
    neural: { nodes: [], connections: [] },
    reproductiveState: null, matePartner: null, fusionId: null,
    ...overrides
  };
}

function makeFusionScenario(topologies, { seed = 7301, name, description } = {}) {
  const random = seededRandom(seed);
  const width = 360, height = 260;
  const centipedes = [];
  const perTopology = 12;
  const clusterSize = 4;
  const clusterCount = perTopology / clusterSize;
  let id = 1;
  for (let topologyIndex = 0; topologyIndex < topologies.length; topologyIndex++) {
    const topology = topologies[topologyIndex];
    const architecture = FUSION_ARCHITECTURES[topology];
    const formations = {
      "1A-parallel": [[-5,0],[5,0],[-5,18],[5,18]],
      "1B-shared-trunk": [[-5,0],[5,0],[-5,18],[5,18]],
      "2C-hierarchical": [[0,0],[6,0],[0,12],[-6,0]],
      "4C-serial": [[-9,0],[-3,0],[3,0],[9,0]],
      "7C-modular": [[0,0],[6,0],[12,0],[6,10.4]]
    }[topology];
    for (let cluster = 0; cluster < clusterCount; cluster++) {
      const centerX = 58 + cluster * 118;
      const centerY = topologies.length === 1 ? 130 : 26 + topologyIndex * 48;
      for (let member = 0; member < clusterSize; member++) {
        const [offsetX, offsetY] = formations[member];
        const jitter = (random() - 0.5) * 0.25;
        centipedes.push(makeCentipede(
          id++,
          centerX + offsetX + jitter,
          centerY + offsetY - jitter,
          architecture,
          { vx: 1, vy: 0 }
        ));
      }
    }
  }
  const slug = topologies.length === 1 ? topologies[0] : "all-architectures";
  return {
    kind: SCENARIO_KIND,
    schemaVersion: SCENARIO_SCHEMA_VERSION,
    id: `fusion-${slug}`,
    name: name || (topologies.length === 1 ? `${topologies[0]} fusion test` : "All five fusion architectures"),
    description: description || "Compact, deterministic fusion stress-test world.",
    tags: ["fusion", "stress-test", "deterministic"],
    seed,
    createdAt: null,
    simulation: {
      tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 12000,
      enabledSystems: {
        fusion: true, reproduction: false, combat: false, plants: false,
        spores: false, climate: false, weather: false, predation: false
      },
      enabledFusionTopologies: [...topologies],
      fusionOptions: { contactTicks: 12, minContactTicks: 6, contactDistance: 20 }
    },
    world: {
      width, height, wrap: false,
      terrain: { mode: "uniform", elevation: 0.5, moisture: 0.5, temperature: 0.5 },
      landmasses: [{ id: "mainland", type: "polygon", points: [[0,0],[width,0],[width,height],[0,height]] }],
      tides: { enabled: false, meanLevel: 0, amplitude: 0, period: 2400, phase: 0 }
    },
    population: { centipedes, plants: [], entities: [] },
    observation: {
      camera: { x: width / 2, y: height / 2, zoom: 1 },
      selectedEntityIds: [],
      telemetry: ["fps", "population", "fusionEvents", "activeFusions", "fusionFailures"],
      stopAfterFusionEvents: topologies.length === 1 ? 8 : 20
    }
  };
}

export function createFusionScenarioSuite(seed = 7301) {
  const topologies = Object.keys(FUSION_ARCHITECTURES);
  return [
    ...topologies.map((topology, index) => makeFusionScenario([topology], { seed: seed + index })),
    makeFusionScenario(topologies, { seed: seed + 5 })
  ];
}

export function validateScenario(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return { valid: false, errors: ["Scenario must be an object."] };
  if (input.kind !== SCENARIO_KIND) errors.push("Unsupported scenario kind.");
  if (input.schemaVersion !== SCENARIO_SCHEMA_VERSION) errors.push(`Unsupported schema version: ${input.schemaVersion}.`);
  if (typeof input.id !== "string" || !input.id.trim()) errors.push("Scenario id is required.");
  if (typeof input.name !== "string" || !input.name.trim()) errors.push("Scenario name is required.");
  if (!finite(input.seed) || !Number.isInteger(input.seed)) errors.push("Scenario seed must be an integer.");
  const world = input.world;
  if (!world || !finite(world.width) || !finite(world.height) || world.width < 32 || world.height < 32) errors.push("World dimensions must be finite and at least 32 × 32.");
  if (!Array.isArray(world?.landmasses)) errors.push("world.landmasses must be an array.");
  const heightmap = world?.terrain?.heightmap;
  if (heightmap != null) {
    if (!Number.isInteger(heightmap.width) || !Number.isInteger(heightmap.height) || heightmap.width < 2 || heightmap.height < 2
      || !Array.isArray(heightmap.data) || heightmap.data.length !== heightmap.width * heightmap.height
      || !heightmap.data.every(value => finite(value) && value >= 0 && value <= 1)) errors.push("terrain.heightmap must contain a complete normalized grid.");
  }
  const tides = world?.tides;
  if (tides && ["meanLevel", "amplitude", "period", "phase"].some(key => !finite(tides[key]))) errors.push("Tide parameters must be finite numbers.");
  else world.landmasses.forEach((landmass, index) => {
    if (!landmass || typeof landmass.id !== "string" || !Array.isArray(landmass.points) || landmass.points.length < 3) errors.push(`Landmass ${index} needs an id and at least three points.`);
    else landmass.points.forEach((point, pointIndex) => {
      if (!Array.isArray(point) || point.length !== 2 || !point.every(finite)) errors.push(`Landmass ${index} point ${pointIndex} must contain finite x/y coordinates.`);
    });
  });
  if (!input.simulation || !Array.isArray(input.simulation.enabledFusionTopologies) || !input.simulation.enabledFusionTopologies.length) errors.push("At least one fusion topology must be enabled.");
  else for (const topology of input.simulation.enabledFusionTopologies) if (!(topology in FUSION_ARCHITECTURES)) errors.push(`Unknown fusion topology: ${topology}.`);
  if (!input.population || !Array.isArray(input.population.centipedes)) errors.push("population.centipedes must be an array.");
  if (input.population && !Array.isArray(input.population.plants)) errors.push("population.plants must be an array.");
  if (input.population && !Array.isArray(input.population.entities)) errors.push("population.entities must be an array.");
  if (Array.isArray(input.population?.plants)) {
    const plantIds = new Set();
    input.population.plants.forEach((plant, index) => {
      if (!plant || !finite(plant.x) || !finite(plant.y)) errors.push(`Plant ${index} needs finite x/y coordinates.`);
      if (Number.isInteger(plant?.id)) {
        if (plantIds.has(plant.id)) errors.push(`Plant ${index} has a duplicate id.`);
        plantIds.add(plant.id);
      }
      if (finite(world?.width) && finite(world?.height) && finite(plant?.x) && finite(plant?.y)
        && (plant.x < 0 || plant.x > world.width || plant.y < 0 || plant.y > world.height)) errors.push(`Plant ${index} position is outside the world.`);
      if (plant?.nodes != null && (!Array.isArray(plant.nodes) || plant.nodes.some(node => !Number.isInteger(node?.id) || !finite(node.x) || !finite(node.y)))) errors.push(`Plant ${index} has invalid branch nodes.`);
    });
  }
  if (Array.isArray(input.population?.centipedes)) {
    const ids = new Set();
    input.population.centipedes.forEach((entity, index) => {
      if (!entity || !Number.isInteger(entity.id) || ids.has(entity.id)) errors.push(`Centipede ${index} has a missing or duplicate integer id.`);
      else ids.add(entity.id);
      for (const key of ["x", "y", "age", "energy", "health", "mass", "radius"]) if (!finite(entity?.[key])) errors.push(`Centipede ${index} has an invalid ${key}.`);
      if (finite(world?.width) && finite(world?.height) && finite(entity?.x) && finite(entity?.y)
        && (entity.x < 0 || entity.x > world.width || entity.y < 0 || entity.y > world.height)) errors.push(`Centipede ${index} position is outside the world.`);
      if (!Number.isInteger(entity?.segments) || entity.segments < 1) errors.push(`Centipede ${index} has an invalid segment count.`);
      if (!finite(entity?.traits?.fusionArchitecture) || entity.traits.fusionArchitecture < 0 || entity.traits.fusionArchitecture > 1) errors.push(`Centipede ${index} has an invalid fusion architecture gene.`);
      if (entity?.neural != null) {
        const nodes = entity.neural.nodes, connections = entity.neural.connections, nodeIds = new Set();
        if (!Array.isArray(nodes) || !Array.isArray(connections)) errors.push(`Centipede ${index} neural network needs node and connection arrays.`);
        else {
          for (const node of nodes) {
            if (!Number.isInteger(node?.id) || nodeIds.has(node.id)) errors.push(`Centipede ${index} has an invalid or duplicate neural node id.`);
            else nodeIds.add(node.id);
          }
          for (const connection of connections) {
            if (!Number.isInteger(connection?.source) || !Number.isInteger(connection?.destination)
              || !nodeIds.has(connection.source) || !nodeIds.has(connection.destination) || !finite(connection.weight)) {
              errors.push(`Centipede ${index} has an invalid neural connection.`);
            }
          }
        }
      }
    });
  }
  return { valid: errors.length === 0, errors };
}

export function exportScenario(scenario, { pretty = true } = {}) {
  const validation = validateScenario(scenario);
  if (!validation.valid) throw new TypeError(`Cannot export invalid scenario: ${validation.errors.join(" ")}`);
  return JSON.stringify(scenario, null, pretty ? 2 : 0);
}

export function importScenario(serialized) {
  const parsed = typeof serialized === "string" ? JSON.parse(serialized) : clone(serialized);
  const validation = validateScenario(parsed);
  if (!validation.valid) throw new TypeError(`Invalid scenario: ${validation.errors.join(" ")}`);
  return parsed;
}

export function migrateScenario(input) {
  const scenario = clone(input);
  if (scenario.schemaVersion === SCENARIO_SCHEMA_VERSION) return importScenario(scenario);
  throw new RangeError(`No migration path from scenario schema version ${scenario.schemaVersion}.`);
}

export function createScenarioStore({ indexedDB = globalThis.indexedDB, databaseName = "boids-scenarios", storeName = "records" } = {}) {
  if (!indexedDB) throw new Error("IndexedDB is unavailable in this environment.");
  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open scenario database."));
  });
  const transact = async (mode, operation) => {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const request = operation(tx.objectStore(storeName));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("Scenario storage operation failed."));
        tx.onabort = () => reject(tx.error || new Error("Scenario storage transaction aborted."));
      });
    } finally { db.close(); }
  };
  return {
    list: () => transact("readonly", store => store.getAll()),
    get: id => transact("readonly", store => store.get(id)),
    save: scenario => {
      const valid = importScenario(scenario);
      return transact("readwrite", store => store.put({ ...valid, updatedAt: new Date().toISOString() }));
    },
    remove: id => transact("readwrite", store => store.delete(id))
  };
}

export const RUNTIME_SAVE_KIND = "boids-runtime-save";
export const RUNTIME_SAVE_VERSION = 1;

export function createRuntimeSave(snapshot, { id = `save-${Date.now()}`, name = "Untitled runtime save" } = {}) {
  if (!snapshot?.world || !Array.isArray(snapshot.world.agents)
    || !finite(snapshot.world.width) || !finite(snapshot.world.height)) {
    throw new TypeError("Runtime save requires a world with finite dimensions and an agent array.");
  }
  if (!snapshot.habitat || !Array.isArray(snapshot.habitat.fields)) {
    throw new TypeError("Runtime save requires a habitat field array.");
  }
  return {
    kind: RUNTIME_SAVE_KIND, version: RUNTIME_SAVE_VERSION, id, name,
    createdAt: new Date().toISOString(), tick: Number(snapshot.world.tick) || 0,
    snapshot: clone(snapshot)
  };
}

export function exportRuntimeSave(save, { pretty = true } = {}) {
  const valid = importRuntimeSave(save);
  return JSON.stringify(valid, null, pretty ? 2 : 0);
}

export function importRuntimeSave(input) {
  const save = typeof input === "string" ? JSON.parse(input) : clone(input);
  if (!save || save.kind !== RUNTIME_SAVE_KIND) throw new TypeError("Unsupported runtime save format.");
  if (save.version !== RUNTIME_SAVE_VERSION) throw new RangeError(`Unsupported runtime save version: ${save.version}.`);
  if (typeof save.id !== "string" || !save.id.trim()) throw new TypeError("Runtime save id is required.");
  const snapshot = save.snapshot;
  if (!snapshot?.world || !Array.isArray(snapshot.world.agents)
    || !finite(snapshot.world.width) || !finite(snapshot.world.height)
    || snapshot.world.width < 32 || snapshot.world.height < 32) {
    throw new TypeError("Runtime save contains an invalid world.");
  }
  if (!snapshot.habitat || !Array.isArray(snapshot.habitat.fields)) throw new TypeError("Runtime save contains an invalid habitat.");
  if (!snapshot.history || !Array.isArray(snapshot.history.samples)) throw new TypeError("Runtime save contains invalid history.");
  return save;
}

export function createRuntimeSaveStore({ indexedDB = globalThis.indexedDB, databaseName = "boids-runtime-saves" } = {}) {
  if (!indexedDB) throw new Error("IndexedDB is unavailable in this environment.");
  const open = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("saves")) db.createObjectStore("saves", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open runtime save database."));
  });
  const transact = async (mode, operation) => {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("saves", mode);
        const request = operation(tx.objectStore("saves"));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("Runtime save operation failed."));
        tx.onabort = () => reject(tx.error || new Error("Runtime save transaction aborted."));
      });
    } finally { db.close(); }
  };
  return {
    list: () => transact("readonly", store => store.getAll()),
    get: id => transact("readonly", store => store.get(id)),
    save: save => transact("readwrite", store => store.put(importRuntimeSave(save))),
    remove: id => transact("readwrite", store => store.delete(id))
  };
}


/**
 * Restore the minimum runtime invariants shared by fresh worlds and persisted saves.
 * Older saves may predate fusion telemetry fields; normalize those omissions once,
 * at the boundary, rather than scattering optional chaining through simulation code.
 */
export function ensureRuntimeWorldShape(world) {
  if (!world || typeof world !== "object" || !Array.isArray(world.agents)) {
    throw new TypeError("Runtime world requires an agents array.");
  }
  for (const key of ["fusions", "fusionEvents"]) {
    if (world[key] == null) world[key] = [];
    else if (!Array.isArray(world[key])) throw new TypeError(`Runtime world ${key} must be an array.`);
  }
  if (!Number.isInteger(world.nextFusionId) || world.nextFusionId < 1) {
    const existing = world.fusions.reduce((max, fusion) => Math.max(max, Number(fusion?.id) || 0), 0);
    world.nextFusionId = existing + 1;
  }
  for (const key of ["fusionContacts1A", "fusionContacts1B", "fusionContacts2C", "fusionContacts4C", "fusionContacts7C"]) {
    if (world[key] == null) world[key] = {};
    else if (typeof world[key] !== "object" || Array.isArray(world[key])) {
      throw new TypeError(`Runtime world ${key} must be an object.`);
    }
  }
  return world;
}
