import test from "node:test";
import assert from "node:assert/strict";
import {createGauntletArena,prepareGauntletArena,updateGauntletArena} from "../organisms/gauntlet-arena.js";
import {centipedeAppendageGeometry} from "../organisms/centipede-anatomy.js";
import {createCustomGauntletScenario} from "../core/scenarios.js";

test("arena features are mirrored and adhesive coverage is one quarter",()=>{
 const a=createGauntletArena(128,80);
 assert.equal(a.sticky.length,4);
 const area=a.sticky.reduce((n,p)=>n+p.w*p.h,0);
 assert.ok(Math.abs(area/(128*80)-.25)<1e-9);
 assert.equal(a.ravines.length,2);
 assert.ok(a.ravines.every(r=>r.bridges.length===3));
 assert.equal(a.walls.length,8);
 assert.equal(a.geysers.length,4);
 assert.equal(a.grass.length,4);
 assert.equal(a.fruit.length,4);
 for(let i=0;i<2;i++){const p=a.sticky[i],q=a.sticky[i+2];assert.equal(p.w,q.w);assert.equal(p.h,q.h)}
});

test("sticky mats reduce motion and geysers damage nearby organisms",()=>{
 const a=createGauntletArena(128,80),world={tick:0,agents:[
  {id:1,x:32,y:20,vx:1,vy:0,radius:2,health:1},
  {id:2,x:64,y:15,vx:0,vy:0,radius:2,health:1}
 ]};
 prepareGauntletArena(world,a);
 updateGauntletArena(world,a,1);
 assert.ok(world.agents[0].vx<.3);
 assert.equal(world.agents[0].gauntletSticky,true);
 assert.ok(world.agents[1].health<1);
});

test("all trunk segments receive evenly spaced leg pairs",()=>{
 const body=Array.from({length:6},(_,i)=>({x:10-i*2,y:10,angle:0}));
 const anatomy=centipedeAppendageGeometry({id:1,x:10,y:10,vx:0,vy:0,segments:6,bodySegments:body,traits:{}},0);
 assert.equal(anatomy.legs.length,10);
 assert.deepEqual([...new Set(anatomy.legs.map(l=>l.segment))],[1,2,3,4,5]);
});

test("starting battle has symmetric formations and visible starter flora",()=>{
 const scenario=createCustomGauntletScenario({count:16,width:128,height:80,seed:161209});
 assert.equal(scenario.population.plants.length,12);
 assert.equal(scenario.population.centipedes.length,16);
 const agents=scenario.population.centipedes;
 for(let i=0;i<agents.length;i++){
  const mirror=agents.find(b=>Math.abs(b.x-(128-agents[i].x))<1e-8&&Math.abs(b.y-agents[i].y)<1e-8);
  assert.ok(mirror,"every combatant has a horizontal mirror");
 }
 assert.ok(agents.every(a=>a.radius>=5));
 assert.ok(agents.every(a=>a.segments<35));
});
