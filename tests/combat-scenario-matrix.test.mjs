import test from "node:test";
import assert from "node:assert/strict";
import { startDuoMatrix, advanceDuoMatrix, configureAncientDuel } from "../combat/scenario-matrix.js";
import { chooseArenaPursuit } from "../combat/arena-ai.js";

const makeWorld=(n=32)=>({tick:10,agents:Array.from({length:n},(_,id)=>({id:id+1,kind:"centipede",dead:false,health:1,age:200,segments:12,energy:1,segmentTrail:[{x:id,y:id}]}))});

test("sixteen-duo matrix requires and pairs exactly 32 distinct living centipedes",()=>{
 const world=makeWorld(),result=startDuoMatrix(world);
 assert.equal(result.status,"started");assert.equal(result.tournament.matches.length,16);
 assert.equal(new Set(result.tournament.matches.flatMap(m=>[m.aId,m.bId])).size,32);
 for(const m of result.tournament.matches){assert.equal(world.agents.find(a=>a.id===m.aId).arenaTargetId,m.bId);assert.equal(world.agents.find(a=>a.id===m.bId).arenaTargetId,m.aId);}
});

test("duo matrix resolves individual knockouts and completes after all 16 matches",()=>{
 const world=makeWorld(),started=startDuoMatrix(world);assert.equal(started.status,"started");
 for(const match of world.arenaTournament.matches)world.agents.find(a=>a.id===match.bId).dead=true;
 const result=advanceDuoMatrix(world,1);
 assert.equal(result.status,"complete");assert.equal(result.score.aWins,16);
 assert.equal(result.history.length,16);
 assert.equal(world.agents.some(a=>a.arenaTargetId!=null),false);
});

test("duo matrix refuses undersized rosters without partial mutation",()=>{
 const world=makeWorld(31),result=startDuoMatrix(world);
 assert.equal(result.status,"insufficient-roster");assert.equal(world.arenaTournament,undefined);
 assert.equal(world.agents.some(a=>a.arenaTargetId!=null),false);
});

test("ancient duel configures exactly two combatants within the 240-480 segment band",()=>{
 const world=makeWorld(4),result=configureAncientDuel(world,1,2,{segments:240});
 assert.equal(result.status,"configured");assert.deepEqual(result.combatants,[1,2]);
 assert.equal(world.agents[0].segments,240);assert.equal(world.agents[1].segments,240);
 assert.equal(world.agents[0].lifeStage,"ancient");assert.equal(world.agents[2].segments,12);
 assert.equal(world.agents[0].arenaTargetId,2);assert.equal(world.agents[1].arenaTargetId,1);
});

test("ancient duel rejects missing or identical fighters",()=>{
 const world=makeWorld(1);assert.equal(configureAncientDuel(world,1,1).status,"invalid");
 assert.equal(configureAncientDuel(world,1,2).status,"invalid");
});

test("all sixteen pairs receive a valid AI pursuit intent for their assigned rival",()=>{
 const world=makeWorld(),result=startDuoMatrix(world);assert.equal(result.status,"started");
 for(const match of result.tournament.matches){
  const a=world.agents.find(x=>x.id===match.aId),b=world.agents.find(x=>x.id===a.arenaTargetId);
  assert.equal(b.id,match.bId);
  assert.ok(chooseArenaPursuit(a,b,world.tick));
  assert.ok(chooseArenaPursuit(b,a,world.tick));
 }
});
