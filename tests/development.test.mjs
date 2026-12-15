import test from "node:test";
import assert from "node:assert/strict";
import { developmentalStage, updateDevelopment } from "../organisms/development.js";

test("developmental stages have stable age boundaries",()=>{
 assert.equal(developmentalStage(0),"hatchling");
 assert.equal(developmentalStage(719),"hatchling");
 assert.equal(developmentalStage(720),"juvenile");
 assert.equal(developmentalStage(1799),"juvenile");
 assert.equal(developmentalStage(1800),"subadult");
 assert.equal(developmentalStage(3599),"subadult");
 assert.equal(developmentalStage(3600),"adult");
 assert.equal(developmentalStage(7199),"adult");
 assert.equal(developmentalStage(7200),"greater");
 assert.equal(developmentalStage(11999),"greater");
 assert.equal(developmentalStage(12000),"elder");
 assert.equal(developmentalStage(17999),"elder");
 assert.equal(developmentalStage(18000),"ancient");
 assert.equal(developmentalStage(50000),"ancient");
});

test("offspring grow gradually through the four visible life stages",()=>{
 const child={age:0,parents:[1,2],juvenileScale:.3};
 updateDevelopment(child,1);
 assert.equal(child.developmentStage,"hatchling");
 assert.ok(child.juvenileScale>=.3&&child.juvenileScale<.31);
 child.age=1800;updateDevelopment(child,1);
 assert.equal(child.developmentStage,"subadult");
 assert.ok(child.juvenileScale<.8);
 child.age=3600;updateDevelopment(child,1);
 assert.equal(child.developmentStage,"adult");
 assert.ok(child.juvenileScale<=1&&child.juvenileScale>.79);
});

test("stage transitions are recorded and established adult scale is preserved",()=>{
 const adult={age:3600,juvenileScale:1};
 updateDevelopment(adult,1);
 assert.equal(adult.developmentStage,"adult");
 assert.equal(adult.juvenileScale,1);
 const growing={age:719,parents:[1,2],juvenileScale:.4};
 updateDevelopment(growing,1);growing.age=720;updateDevelopment(growing,1);
 assert.deepEqual(growing.developmentTransition,{from:"hatchling",to:"juvenile",age:720});
});

test("advanced age stages progress independently after adult maturity",()=>{
 const agent={age:3600,juvenileScale:1};
 updateDevelopment(agent,1);
 assert.equal(agent.developmentStage,"adult");
 assert.equal(agent.developmentProgress,0);
 agent.age=9600;updateDevelopment(agent,1);
 assert.equal(agent.developmentStage,"greater");
 assert.equal(agent.developmentProgress,.5);
 agent.age=12000;updateDevelopment(agent,1);
 assert.equal(agent.developmentStage,"elder");
 assert.equal(agent.developmentProgress,0);
 agent.age=18000;updateDevelopment(agent,1);
 assert.equal(agent.developmentStage,"ancient");
 assert.equal(agent.developmentProgress,1);
 assert.equal(agent.juvenileScale,1);
});
