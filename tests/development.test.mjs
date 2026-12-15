import test from "node:test";
import assert from "node:assert/strict";
import { developmentalStage, updateDevelopment, DEVELOPMENT_STAGES, ANCIENT_GROWTH_DURATION } from "../organisms/development.js";

test("seven lifecycle stages use the agreed extended tick boundaries",()=>{
 const boundaries=[0,7199,7200,28799,28800,71999,72000,172799,172800,345599,345600,575999,576000,900000];
 const expected=["hatchling","hatchling","juvenile","juvenile","subadult","subadult","adult","adult","greater","greater","elder","elder","ancient","ancient"];
 assert.deepEqual(boundaries.map(developmentalStage),expected);
 assert.deepEqual(DEVELOPMENT_STAGES.map(s=>s.id),["hatchling","juvenile","subadult","adult","greater","elder","ancient"]);
});

test("offspring grow continuously through each stage without transition shrinkage",()=>{
 const child={age:0,parents:[1,2],juvenileScale:.3};
 const samples=[0,7199,7200,28799,28800,71999,72000,172799,172800,345599,345600,575999,576000];
 const sizes=samples.map(age=>{child.age=age;updateDevelopment(child,1);return child.juvenileScale});
 for(let i=1;i<sizes.length;i++)assert.ok(sizes[i]>=sizes[i-1],`growth regressed at sample ${i}`);
 for(let i=1;i<sizes.length;i++)assert.ok(sizes[i]>sizes[i-1],`growth stalled at sample ${i}`);
 assert.ok(sizes[2]>=sizes[1],"juvenile transition must not reset size");
 assert.ok(sizes[4]>=sizes[3],"subadult transition must not reset size");
 assert.ok(sizes[6]>=sizes[5],"adult transition must not reset size");
});

test("each completed pre-ancient stage grows the body by 75 percent",()=>{
 const child={age:0,parents:[1,2],juvenileScale:.3};
 const entry=[0,7200,28800,72000,172800,345600,576000];
 const exit=[7200,28800,72000,172800,345600,576000];
 for(let i=0;i<exit.length;i++){
  child.age=entry[i];updateDevelopment(child,1);const start=child.juvenileScale;
  child.age=exit[i]-1;updateDevelopment(child,1);
  assert.ok(child.juvenileScale/start>1.74&&child.juvenileScale/start<=1.75);
 }
});

test("Ancient organisms grow to exactly twice entry size then stop",()=>{
 const child={age:576000,parents:[1,2],juvenileScale:.3};
 updateDevelopment(child,1);const entry=child.juvenileScale;
 child.age=576000+ANCIENT_GROWTH_DURATION/2;updateDevelopment(child,1);
 assert.ok(Math.abs(child.juvenileScale-entry*1.5)<1e-9);
 child.age=576000+ANCIENT_GROWTH_DURATION;updateDevelopment(child,1);
 assert.ok(Math.abs(child.juvenileScale-entry*2)<1e-9);
 child.age=900000;updateDevelopment(child,1);
 assert.equal(child.juvenileScale,entry*2);
});

test("transitions are recorded and authored adult scenario scale is preserved",()=>{
 const adult={age:72000,juvenileScale:1};
 updateDevelopment(adult,1);
 assert.equal(adult.developmentStage,"adult");
 assert.equal(adult.juvenileScale,1);
 const child={age:7199,parents:[1,2],juvenileScale:.3};
 updateDevelopment(child,1);child.age=7200;updateDevelopment(child,1);
 assert.deepEqual(child.developmentTransition,{from:"hatchling",to:"juvenile",age:7200});
});
