import test from"node:test";
import assert from"node:assert/strict";
import{updateHabitatRefugia}from"../organisms/habitat.js";
test("habitat suitability excludes water and identifies connected refugia",()=>{
 const env={cols:5,rows:3,fields:Array.from({length:15},(_,i)=>({water:i===7,temperature:.58,moisture:.52,nutrients:.7}))};
 const summary=updateHabitatRefugia(env);
 assert.equal(summary.patchCount,1);
 assert.equal(summary.suitableCells,14);
 assert.equal(env.fields[7].suitability,0);
 assert.equal(env.fields[7].refugeId,null);
 assert.equal(env.fields[0].refugeId,env.fields[14].refugeId);
 assert.equal(summary.fragmentation,0);
});
test("water channels split otherwise suitable habitat into distinct refugia",()=>{
 const env={cols:5,rows:3,fields:Array.from({length:15},(_,i)=>({water:i%5===2,temperature:.58,moisture:.52,nutrients:.7}))};
 const summary=updateHabitatRefugia(env);
 assert.equal(summary.patchCount,2);
 assert.equal(env.fields[0].refugeId,env.fields[4].refugeId);
 assert.notEqual(env.fields[0].refugeId,env.fields[14].refugeId);
 assert.ok(summary.fragmentation>0);
});
test("poor climate and nutrient conditions reduce suitability below refuge threshold",()=>{
 const env={cols:2,rows:1,fields:[{water:false,temperature:.58,moisture:.52,nutrients:.7},{water:false,temperature:0,moisture:0,nutrients:0}]};
 const summary=updateHabitatRefugia(env);
 assert.equal(summary.suitableCells,1);
 assert.equal(env.fields[1].refugeId,null);
 assert.ok(env.fields[1].suitability<.48);
});
test("invalid habitat grids are rejected",()=>assert.throws(()=>updateHabitatRefugia({cols:2,rows:2,fields:[]}),/grid/));
