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
  const perTopology = 20;
  const clusterSize = 5;
  const clusterCount = perTopology / clusterSize;
  let id = 1;
  for (let topologyIndex = 0; topologyIndex < topologies.length; topologyIndex++) {
    const topology = topologies[topologyIndex];
    const architecture = FUSION_ARCHITECTURES[topology];
    const formations = {
      "1A-parallel": [[-8,-3],[8,-3],[-8,3],[8,3],[0,13]],
      "1B-shared-trunk": [[-8,-3],[8,-3],[-8,3],[8,3],[0,13]],
      "2C-hierarchical": [[0,-7],[7,0],[0,7],[-7,0],[0,0]],
      "4C-serial": [[-14,0],[-7,0],[0,0],[7,0],[14,0]],
      "7C-modular": [[-7,-6],[7,-6],[-7,6],[7,6],[0,0]]
    }[topology];
    for (let cluster = 0; cluster < clusterCount; cluster++) {
      const centerX = width * (0.14 + (cluster + 0.5) / clusterCount * 0.72);
      const centerY = topologies.length === 1 ? height * 0.5 : 22 + topologyIndex * 43;
      for (let member = 0; member < clusterSize; member++) {
        const [offsetX, offsetY] = formations[member];
        const jitter = (random() - 0.5) * 0.8;
        centipedes.push(makeCentipede(
          id++,
          centerX + offsetX + jitter,
          centerY + offsetY - jitter,
          architecture,
          { vx: 0.7 + random() * 0.5, vy: (random() - 0.5) * 0.22, age: 1500 + random() * 4200, energy: 1.25 + random() * 1.1, health: 0.72 + random() * 0.28, segments: 7 + Math.floor(random() * 13), segmentAges: Array.from({ length: 7 + Math.floor(random() * 13) }, () => 900 + random() * 2400), traits: { maturity: 1, fusionAffinity: 0.8 + random() * 0.2, coordination: 0.72 + random() * 0.28, fusionArchitecture: architecture, size: 0.72 + random() * 0.56, speed: 0.38 + random() * 0.55, metabolism: 0.35 + random() * 0.45, fertility: 0.25 + random() * 0.7, aggression: 0.2 + random() * 0.7, attack: 0.65 + random() * 0.8, defense: 0.65 + random() * 0.8 } }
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
    description: description || "Compact, deterministic fusion stress-test world with five-member cohorts, varied maturity, body size and neural/behavioural traits.",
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
      fusionOptions: { contactTicks: 8, minContactTicks: 3, contactDistance: 24, maxHeadingDifference: 1.65 }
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
      stopAfterFusionEvents: 999999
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


export function createFightCageScenarioSuite(seed = 9101) {
  const specs = [
    { id: "cage-duel", name: "Ultra-tiny · Head-to-head duel", width: 48, height: 36, count: 2, teams: 2, size: "matched", toughness: "elite", description: "Two heavily armoured adults in a pocket-sized arena. Tests sustained contact and injury recovery." },
    { id: "cage-pairs", name: "Ultra-tiny · Two-on-two scrum", width: 56, height: 40, count: 4, teams: 2, size: "matched", toughness: "elite", description: "Two durable pairs collide in a narrow arena. Tests target switching and multi-attacker pressure." },
    { id: "cage-pack", name: "Ultra-tiny · Pack melee", width: 64, height: 46, count: 12, teams: 2, size: "mixed", toughness: "heavy", description: "Twelve tough adults start in opposing formations. Tests crowd contact, knockback and opportunistic predation." },
    { id: "cage-apex", name: "Ultra-tiny · Apex gauntlet", width: 72, height: 52, count: 13, teams: 2, size: "apex", toughness: "heavy", description: "One oversized armoured apex faces twelve durable, fast attackers. Tests size advantage and coordinated pressure." },
    { id: "cage-chaos", name: "Ultra-tiny · No-exit chaos", width: 72, height: 52, count: 20, teams: 4, size: "mixed", toughness: "heavy", description: "Four close-packed factions in a tiny enclosure. Tests repeated collisions, cascading injuries and survival under extreme density." },
    { id: "cage-gauntlet-24", name: "Ultra-tiny · 24-body gauntlet", width: 88, height: 64, count: 24, teams: 4, size: "mixed", toughness: "elite", description: "Twenty-four armoured combatants in four squads. Tests sustained multi-front engagements." },
    { id: "cage-gauntlet-32", name: "Ultra-tiny · 32-body swarm gauntlet", width: 104, height: 72, count: 32, teams: 4, size: "mixed", toughness: "elite", description: "Thirty-two durable combatants in a dense four-faction melee. Stress-tests target selection, collisions and survival." }
  ];
  return specs.map((spec, scenarioIndex) => {
    const random = seededRandom(seed + scenarioIndex * 97);
    const center = spec.width / 2;
    const centipedes = Array.from({ length: spec.count }, (_, index) => {
      const team = index % spec.teams;
      const teamAngle = team / spec.teams * Math.PI * 2;
      const side = Math.cos(teamAngle);
      const lane = Math.floor(index / spec.teams);
      const apex = spec.size === "apex" && index === 0;
      const size = apex ? 1.8 : spec.size === "matched" ? 1.12 + random() * 0.12 : spec.size === "mixed" ? 0.88 + random() * 0.62 : 0.68 + random() * 0.42;
      const formationRadius = apex ? 12.5 : 8 + random() * 6;
      const laneOffset = (lane - Math.floor(spec.count / spec.teams / 2)) * (spec.size === "matched" ? 4.5 : 3.5);
      const x = spec.width / 2 + Math.cos(teamAngle) * formationRadius - Math.sin(teamAngle) * laneOffset;
      const y = spec.height / 2 + Math.sin(teamAngle) * formationRadius + Math.cos(teamAngle) * laneOffset;
      const architecture = Object.values(FUSION_ARCHITECTURES)[index % 5];
      const traits = {
        maturity: 1, fusionAffinity: 0.08, coordination: 0.45 + random() * 0.5,
        fusionArchitecture: architecture, size, speed: (apex ? 0.42 : 0.72 + random() * 0.48) * 0.25, acceleration: 0.12,
        metabolism: 0.38 + random() * 0.35, fertility: 0.1,
        carnivory: 0.72 + random() * 0.25, aggression: 0.82 + random() * 0.18,
        attack: apex ? 2.25 : 1.35 + random() * 0.8,
        damage: apex ? 1.9 : 1.15 + random() * 0.65,
        defense: apex ? 4.2 : (spec.toughness === "elite" ? 3.0 : 2.4) + random() * 1.1,
        armour: apex ? 4.5 : (spec.toughness === "elite" ? 3.2 : 2.5) + random() * 0.9,
        attackSpeed: apex ? 0.9 : 0.9 + random() * 0.35,
        attackCost: 0.45 + random() * 0.35, tracking: 1.2 + random() * 0.5,
        flee: apex ? 0.15 : 0.35 + random() * 0.3, visionRange: 1.6, visionArc: 1.8,
        maneuverability: apex ? 0.62 : 1.1 + random() * 0.4
      };
      const segments = apex ? 32 : spec.size === "matched" ? 18 : 14 + Math.floor(random() * 9);
      return makeCentipede(index + 1, x, y, architecture, {
        age: 4200 + random() * 2600, energy: 2.45 + random() * 0.5,
        health: 1, segments,
        segmentAges: Array.from({ length: segments }, () => 1400 + random() * 1800),
        radius: 2.5 * size, mass: size ** 3 * (apex ? 1.45 : 1.18), baseMass: size ** 3 * (apex ? 1.45 : 1.18),
        massScale: size, juvenileScale: 1, vx: -Math.cos(teamAngle) * (apex ? 0.18 : 0.62 + random() * 0.3) * 0.25,
        vy: -Math.sin(teamAngle) * (apex ? 0.18 : 0.62 + random() * 0.3) * 0.25, sex: index % 2 ? "male" : "female",
        traits
      });
    });
    return {
      kind: SCENARIO_KIND, schemaVersion: SCENARIO_SCHEMA_VERSION,
      id: spec.id, name: spec.name, description: spec.description,
      tags: ["combat", "fight-cage", "ultra-tiny", "deterministic", "no-background"],
      seed: seed + scenarioIndex * 97, createdAt: null,
      simulation: {
        tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 12000,
        enabledSystems: { fusion: false, vision: true, reproduction: false, combat: true, needs: false, plants: false, spores: false, climate: false, weather: false, predation: false },
        enabledFusionTopologies: Object.keys(FUSION_ARCHITECTURES),
        fusionOptions: { contactTicks: 999999, minContactTicks: 999999, contactDistance: 0 }
      },
      world: {
        width: spec.width, height: spec.height, wrap: false,
        terrain: { mode: "uniform", elevation: 0.5, moisture: 0.35, temperature: 0.62 },
        landmasses: [{ id: "cage-floor", type: "polygon", points: [[0,0],[spec.width,0],[spec.width,spec.height],[0,spec.height]] }],
        tides: { enabled: false, meanLevel: 0, amplitude: 0, period: 2400, phase: 0 }
      },
      population: { centipedes, plants: [], entities: [] },
      observation: { camera: { x: spec.width / 2, y: spec.height / 2, zoom: 1 }, selectedEntityIds: [], telemetry: ["fps","population","combatHits","combatKills","injuries"], stopAfterFusionEvents: 999999 }
    };
  });
}


export function createCustomGauntletScenario(options = {}) {
  const count = Math.max(2, Math.min(500, Math.floor(Number(options.count) || 16)));
  const width = Math.max(32, Math.min(4096, Math.floor(Number(options.width) || 96)));
  const height = Math.max(32, Math.min(4096, Math.floor(Number(options.height) || 64)));
  const age = Math.max(100, Math.min(100000, Number(options.age) || 9000));
  const size = Math.max(0.35, Math.min(4, Number(options.size) || 1.15));
  const lengthMultiplier = Math.max(0.5, Math.min(2.5, Number(options.lengthMultiplier) || 1));
  const health = Math.max(0.1, Math.min(8, Number(options.health) || 1.4));
  const speed = Math.max(0.02, Math.min(2, Number(options.speed) || 0.25));
  const defense = Math.max(0.1, Math.min(8, Number(options.defense) || 3.4));
  const attack = Math.max(0.1, Math.min(8, Number(options.attack) || 1.5));
  const acceleration = Math.max(0.01, Math.min(1, Number(options.acceleration) || 0.12));
  const teams = Math.max(2, Math.min(8, Math.floor(Number(options.teams) || 4)));
  const seed = Math.floor(Number(options.seed) || 161209);
  const random = seededRandom(seed);
  const centipedes = Array.from({ length: count }, (_, index) => {
    const duoIndex=Math.floor(index/2),team=duoIndex<Math.ceil(count/4)?0:1;
    const sideX=team===0?.24:.76,duoColumn=duoIndex%4,duoRow=Math.floor((duoIndex%(Math.ceil(count/4)))/4);
    const x=width*(sideX+(duoColumn-1.5)*.045)+(index%2?2.2:-2.2),y=height*(.22+duoRow*.18);
    const angle=Math.atan2(height/2-y,width/2-x);
    const phenotypeSize = size * (0.88 + random() * 0.24);
    const segments = Math.max(8, Math.min(48, Math.round(12 * phenotypeSize * lengthMultiplier)));
    const architecture = Object.values(FUSION_ARCHITECTURES)[index % 5];
    const traits = {
      maturity: 1, fusionAffinity: 0.04, coordination: 0.55 + random() * 0.4,
      fusionArchitecture: architecture, size: phenotypeSize, speed: speed * (0.9 + random() * 0.2),
      acceleration, metabolism: 0.35 + random() * 0.25, fertility: 0.05,
      carnivory: 0.8, aggression: 0.85 + random() * 0.15,
      attack: attack * (0.9 + random() * 0.2), damage: attack * (0.75 + random() * 0.25),
      defense: defense * (0.9 + random() * 0.2), armour: defense * (0.9 + random() * 0.2),
      attackSpeed: 0.9 + random() * 0.25, attackCost: 0.4 + random() * 0.25,
      tracking: 1.2, flee: 0.18, visionRange: 1.6, visionArc: 1.8,
      maneuverability: 0.75 + random() * 0.25
    };
    const heading = angle + Math.PI + (random() - 0.5) * 0.4;
    const mass = phenotypeSize ** 3 * 1.25;
    return makeCentipede(index + 1, x, y, architecture, {
      age: age * (0.94 + random() * 0.12), energy: 2.4,
      health, segments, segmentAges: Array.from({ length: segments }, (_, part) => Math.max(0, age - part * 180)),
      radius: 5 * phenotypeSize, mass, baseMass: mass, massScale: 1, gauntletTeam: team, gauntletDuo: Math.floor(index/2)+1, gauntletPartnerId: index%2===0?index+2:index,
      vx: Math.cos(heading) * speed * 0.65, vy: Math.sin(heading) * speed * 0.65,
      sex: index % 2 ? "male" : "female", traits
    });
  });
  return {
    kind: SCENARIO_KIND, schemaVersion: SCENARIO_SCHEMA_VERSION,
    id: "custom-gauntlet-" + seed, name: `Ultra-tiny · ${count}-elder duo gauntlet`,
    description: `Compact arena with ${count} adult centipedes in ${Math.floor(count/2)} bonded combat duos across two opposing teams. Partners coordinate target focus and support.`,
    tags: ["combat", "fight-cage", "gauntlet", "ultra-tiny", "deterministic", "no-background", "arena"],
    seed, createdAt: null,
    simulation: {
      tickRate: 20, timeScale: 1, startPaused: false, maxTicks: 12000,
      enabledSystems: { fusion: false, vision: true, reproduction: false, combat: true, needs: false, plants: false, spores: false, climate: false, weather: false, predation: false },
      enabledFusionTopologies: Object.keys(FUSION_ARCHITECTURES),
      fusionOptions: { contactTicks: 999999, minContactTicks: 999999, contactDistance: 0 }
    },
    world: {
      width, height, wrap: false,
      terrain: { mode: "uniform", elevation: 0.5, moisture: 0.35, temperature: 0.62 },
      landmasses: [{ id: "gauntlet-floor", type: "polygon", points: [[0,0],[width,0],[width,height],[0,height]] }],
      tides: { enabled: false, meanLevel: 0, amplitude: 0, period: 2400, phase: 0 }
    },
    population: { centipedes, plants: [], entities: [] },
    observation: { camera: { x: width / 2, y: height / 2, zoom: 1 }, selectedEntityIds: [], telemetry: ["fps","population","combatHits","combatKills","injuries"], stopAfterFusionEvents: 999999 }
  };
}

export function createMaximumCentipedeArenaScenario(seed=768004) {
  // Two full-length Ancients keep the 1,536-segment stress test meaningful
  // without doubling the body-update and sprite-draw workload again.
  const width=72000,height=54000,positions=[[.14,.5],[.86,.5]];
  const traits={fusionArchitecture:.5,size:1.8,mass:2.4,speed:.35,metabolism:.3,maximumLength:3,segmentCount:2,bodyLength:2,bodyWidth:2,bodyHeight:2,segmentSize:2,segmentSpacing:1.8,segmentGrowth:2.5,growthEfficiency:2,maturationRate:2,developmentalFlexibility:2,regionalGrowth:2,exoskeletonThickness:2,armourCoverage:1,attack:2.5,damage:2.5,defense:2.5,aggression:1.8,attackSpeed:2.5,attackCost:.25,locomotorEfficiency:1.8,metabolicEfficiency:1.8,maintenanceEfficiency:1.8,repairEfficiency:2,regenerationRate:2,regenerationCapacity:2,energyReserve:.8,bioluminescence:.65,fluorescence:.45};
  const centipedes=positions.map(([px,py],index)=>{const x=width*px,y=height*py,angle=index===0?0:Math.PI,segments=768,age=576000;return makeCentipede(index+1,x,y,.5,{age,energy:2.8,health:1,injury:0,segments,segmentAges:Array.from({length:segments},(_,i)=>Math.max(0,age-i*600)),mass:1400,baseMass:1400,massScale:1.25,juvenileScale:1,radius:8.5,vx:Math.cos(angle)*.16,vy:Math.sin(angle)*.16,traits:{...traits,hue:index===0?8:202}})});
  return {kind:SCENARIO_KIND,schemaVersion:SCENARIO_SCHEMA_VERSION,id:"maximum-centipede-arena",name:"Maximum Centipedes · Two Ancients",description:"Two maximum-build Ancient centipedes, each starting with 768 articulated segments, face across a greatly expanded arena. Their bodies continue to use the inherited segment sprite artwork. Combat is enabled; feeding, reproduction and fusion are disabled.",tags:["fight-cage","maximum-centipede","two-ancients","arena"],seed,createdAt:null,simulation:{tickRate:20,timeScale:1,startPaused:false,maxTicks:120000,enabledSystems:{fusion:false,vision:true,reproduction:false,combat:true,needs:false,plants:false,spores:false,climate:false,weather:false,predation:false,parasitism:false},enabledFusionTopologies:Object.keys(FUSION_ARCHITECTURES),fusionOptions:{contactTicks:999999,minContactTicks:999999,contactDistance:0}},world:{width,height,wrap:false,terrain:{mode:"uniform",elevation:.5,moisture:.35,temperature:.62},landmasses:[{id:"arena-floor",type:"polygon",points:[[0,0],[width,0],[width,height],[0,height]]}],tides:{enabled:false,meanLevel:0,amplitude:0,period:2400,phase:0}},population:{centipedes,plants:[],entities:[]},observation:{camera:{x:width/2,y:height/2,zoom:1},selectedEntityIds:[],telemetry:["fps","population","combatHits","combatKills","injuries"],stopAfterFusionEvents:999999}};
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
