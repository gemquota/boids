import test from "node:test";
import assert from "node:assert/strict";
import { createArenaState, startArenaRound, advanceArenaRound, startNextArenaRound } from "../combat/arena.js";

function world(){
 return{tick:100,agents:[
  {id:1,kind:"centipede",health:1,dead:false},
  {id:2,kind:"centipede",health:1,dead:false},
  {id:3,kind:"centipede",x:8,y:0,health:1,dead:false}
 ],arena:createArenaState()};
}

test("arena round starts with explicit fighters and locks the opponent",()=>{
 const w=world(),r=startArenaRound(w,1,2,{duration:90});
 assert.equal(r.status,"started");assert.equal(w.arena.round,1);
 assert.equal(w.agents[0].lockedTargetId,2);assert.equal(w.agents[1].arenaTargetId,1);
});

test("arena round records knockout, score and next-round state",()=>{
 const w=world();startArenaRound(w,1,2,{duration:90});
 w.agents[1].dead=true;w.tick+=12;
 const r=advanceArenaRound(w,1);
 assert.equal(r.status,"complete");assert.equal(r.outcome,"win");
 assert.equal(r.score.wins,1);assert.equal(r.history[0].round,1);
 const next=startNextArenaRound(w);
 assert.equal(next.status,"started");assert.equal(w.arena.round,2);assert.equal(w.arena.opponentId,3);
});

test("arena timeout resolves by remaining health and rejects invalid fighters",()=>{
 const w=world();assert.equal(startArenaRound(w,1,1).status,"invalid");
 startArenaRound(w,1,2,{duration:60});w.agents[0].health=.8;w.agents[1].health=.4;
 const r=advanceArenaRound(w,60);
 assert.equal(r.outcome,"win");assert.equal(r.score.wins,1);
});
