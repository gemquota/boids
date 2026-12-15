import test from "node:test";
import assert from "node:assert/strict";
import { CENTIPEDE_STAGE_SEGMENT_LIMITS, developmentalSegmentCount, maximumDevelopmentalSegmentCount } from "../organisms/centipedes.js";
import { createMaximumCentipedeArenaScenario } from "../core/scenarios.js";

test("maximum-length gene raises Ancient physical segment ceiling to 768",()=>{
  assert.equal(maximumDevelopmentalSegmentCount("ancient",{maximumLength:3}),768);
  assert.equal(maximumDevelopmentalSegmentCount("ancient",{maximumLength:1}),256);
  assert.equal(maximumDevelopmentalSegmentCount("elder",{maximumLength:3}),384);
});

test("segment-count modifiers shape realised count without changing stage schedule",()=>{
  const base=developmentalSegmentCount("ancient",.5,{maximumLength:3});
  const amplified=developmentalSegmentCount("ancient",.5,{maximumLength:3,segmentCount:2,bodyLength:2,segmentGrowth:2.5,growthEfficiency:2,maturationRate:2,developmentalFlexibility:2,regionalGrowth:2});
  assert.ok(amplified>=base);
  assert.equal(CENTIPEDE_STAGE_SEGMENT_LIMITS.ancient[0],128);
  assert.equal(CENTIPEDE_STAGE_SEGMENT_LIMITS.ancient[1],256);
  assert.equal(maximumDevelopmentalSegmentCount('ancient',{maximumLength:3}),768);
});

test("maximum-centipede arena contains four 768-segment Ancients",()=>{
  const scenario=createMaximumCentipedeArenaScenario();
  assert.equal(scenario.population.centipedes.length,4);
  assert.equal(scenario.world.width,36000);
  assert.equal(scenario.world.height,27000);
  for(const organism of scenario.population.centipedes){
    assert.equal(organism.segments,768);
    assert.equal(organism.traits.maximumLength,3);
    assert.equal(organism.age,576000);
    assert.ok(organism.massScale<=1.25);
  }
});
