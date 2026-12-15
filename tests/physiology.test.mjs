import test from "node:test";
import assert from "node:assert/strict";
import { growthAllocation, updatePhysiology } from "../organisms/physiology.js";

test("growth allocation protects the inherited energy reserve",()=>{
  assert.equal(growthAllocation({energy:0,traits:{energyReserve:.5,growthEfficiency:2}}),0);
  assert.ok(growthAllocation({energy:2.8,traits:{energyReserve:.5,growthEfficiency:1}})>0.99);
});

test("regeneration spends only energy above reserve and repairs injury",()=>{
  const world={agents:[{energy:2,health:.8,injury:.2,traits:{energyReserve:.5,repairEfficiency:2,regenerationRate:2,regenerationCapacity:2}}]};
  const before=world.agents[0].energy;
  const result=updatePhysiology(world,1000);
  assert.ok(world.agents[0].health>.8);
  assert.ok(world.agents[0].injury<.2);
  assert.ok(world.agents[0].energy<before);
  assert.ok(world.agents[0].energy>=2.8*.5);
  assert.ok(result.repaired>0);
});
