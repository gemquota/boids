import test from "node:test";
import assert from "node:assert/strict";
import {
  PLANT_GUILDS, PLANT_GUILD_IDS, createPlantGenome, germinatePlant,
  growPlant, applyPlantDefenseOnBite, plantPhenology, classifyPlantGuild
} from "../organisms/plant_genetics.js";

test("plant genomes expose distinct terrestrial, aquatic and fungal guilds", () => {
  assert.equal(PLANT_GUILD_IDS.length, 13);
  for (const id of PLANT_GUILD_IDS) assert.ok(Array.isArray(PLANT_GUILDS[id].biomes) && PLANT_GUILDS[id].biomes.length);
  for (const id of PLANT_GUILD_IDS) {
    const genome = createPlantGenome(() => .5, null, id);
    assert.equal(genome.guild, id);
    assert.ok(PLANT_GUILDS[id].accent.startsWith("#"));
    assert.ok(Number.isFinite(genome.traits.bioluminescence));
    assert.ok(Number.isFinite(genome.traits.salinityTolerance));
    assert.ok(Number.isFinite(genome.traits.saprotrophy));
  }
  assert.equal(classifyPlantGuild({waterAffinity:1.8,salinityTolerance:1.8,rooting:1.5}), "salt-mangrove");
  assert.equal(classifyPlantGuild({saprotrophy:1.9,shadeTolerance:1.8,branching:1.3,lightAffinity:.1}), "shelf-mycelium");
});

test("plant growth responds to local shade, salinity, season and fungal substrate", () => {
  const genome = createPlantGenome(() => .5, null, "salt-mangrove");
  const plant = germinatePlant(20, 20, genome, () => .5);
  const result = growPlant(plant, {light:.8,shade:.2,moisture:.8,temperature:.55,nutrients:.8,salinity:.8,humus:.3,season:1}, 100, () => .5);
  assert.ok(result.biomass > 0);
  assert.ok(Number.isFinite(result.nutrientUptake));
  assert.equal(plant.localSalinity,.8);
  const fungus = germinatePlant(20,20,createPlantGenome(()=>.5,null,"sporecap-fungus"),()=>.5);
  const fungalResult = growPlant(fungus,{light:.2,shade:.8,moisture:.8,temperature:.55,nutrients:.8,humus:.9,season:2},100,()=>.5);
  assert.ok(fungalResult.nutrientUptake >= 0);
  assert.equal(fungus.guild,"sporecap-fungus");
});

test("thorny and toxic plant guilds damage unadapted grazers", () => {
  const thorny=germinatePlant(10,10,createPlantGenome(()=>.5,null,"thornbriar"),()=>.5);
  const toxic=germinatePlant(10,10,createPlantGenome(()=>.5,null,"venomfern"),()=>.5);
  const grazer={x:12,y:10,vx:0,vy:0,health:1,injury:0,traits:{defense:0,toxinResistance:0,frugivory:.4}};
  const spineResult=applyPlantDefenseOnBite(thorny,grazer,.8,{random:()=>0});
  const toxinResult=applyPlantDefenseOnBite(toxic,grazer,.8,{random:()=>0});
  assert.ok(spineResult.thornDamage>0);
  assert.ok(toxinResult.toxinAdded>0);
  assert.ok(grazer.health<1);
  assert.ok(grazer.toxinLoad>0);
});

test("ripe fruit reduces plant defences and provides frugivore nutrition", () => {
  const plant=germinatePlant(10,10,createPlantGenome(()=>.5,null,"thornbriar"),()=>.5);
  const grazer={x:10,y:10,vx:0,vy:0,health:1,injury:0,traits:{defense:0,toxinResistance:0,frugivory:1}};
  const result=applyPlantDefenseOnBite(plant,grazer,.8,{isFruit:true,random:()=>1});
  assert.equal(result.thornDamage,0);
  assert.equal(result.toxinAdded,0);
  assert.ok(result.nutritionMult>1);
});

test("plant phenology adds seasonal hue and trait-scaled twilight bioluminescence", () => {
  const plant={traits:{pigment:160,bioluminescence:1.4},phenologyTicks:28800*6+28800*.5,currentDaylight:.02};
  const summer=plantPhenology(plant,28800,false,1);
  const winter=plantPhenology(plant,28800,false,3);
  assert.ok(summer.twilightGlow>0);
  assert.notEqual(summer.visualHue,winter.visualHue);
});

test("biome-specific plants strongly prefer their native biome", () => {
  const genome = createPlantGenome(() => .5, null, "dune-cactus");
  const arid = germinatePlant(10,10,genome,()=>.5);
  const forest = germinatePlant(10,10,genome,()=>.5);
  const env = {light:.8,moisture:.25,temperature:.55,nutrients:.8,season:1};
  growPlant(arid,{...env,biome:"arid"},100,()=>.5);
  growPlant(forest,{...env,biome:"forest"},100,()=>.5);
  assert.ok(arid.energy > forest.energy);
  assert.deepEqual(PLANT_GUILDS["savanna-fan"].biomes,["grassland","arid"]);
});
