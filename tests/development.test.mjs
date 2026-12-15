import test from "node:test";
import assert from "node:assert/strict";
import { developmentalStage, updateDevelopment, DEVELOPMENT_STAGES, ANCIENT_GROWTH_DURATION } from "../organisms/development.js";

test("seven lifecycle stages use the agreed six-minute-day boundaries",()=>{
 const boundaries=[0,3599,3600,14399,14400,35999,36000,71999,72000,143999,144000,287999,288000,576000];
 const expected=["hatchling","hatchling","juvenile","juvenile","subadult","subadult","adult","adult","greater","greater","elder","elder","ancient","ancient"];
 assert.deepEqual(boundaries.map(developmentalStage),expected);
 assert.deepEqual(DEVELOPMENT_STAGES.map(s=>s.id),["hatchling","juvenile","subadult","adult","greater","elder","ancient"]);
 assert.deepEqual(DEVELOPMENT_STAGES.map(s=>s.start),[0,3600,14400,36000,72000,144000,288000]);
});

test("offspring grow continuously through every stage without transition shrinkage",()=>{
 const child={age:0,parents:[1,2],juvenileScale:.3};
 const samples=[0,3599,3600,14399,14400,35999,36000,71999,72000,143999,144000,287999,288000];
 const sizes=samples.map(age=>{child.age=age;updateDevelopment(child,1);return child.juvenileScale});
 for(let i=1;i<sizes.length;i++)assert.ok(sizes[i]>=sizes[i-1],`growth regressed at sample ${i}`);
 for(let i=1;i<sizes.length;i++)assert.ok(sizes[i]>sizes[i-1],`growth stalled at sample ${i}`);
});

test("pre-Ancient stage maxima rise by 50 percent and Ancient doubles entry size",()=>{
 const child={age:0,parents:[1,2],juvenileScale:.3};
 const starts=[0,3600,14400,36000,72000,144000,288000];
 const ends=[3600,14400,36000,72000,144000,288000];
 const expected=[2,1.5,1.5,1.5,1.5,1.5];
 for(let i=0;i<ends.length;i++){
  child.age=starts[i];updateDevelopment(child,1);const start=child.juvenileScale;
  child.age=ends[i]-1;updateDevelopment(child,1);
  assert.ok(Math.abs(child.juvenileScale/start-expected[i])<0.001);
 }
 child.age=288000;updateDevelopment(child,1);const ancientEntry=child.juvenileScale;
 child.age=288000+ANCIENT_GROWTH_DURATION;updateDevelopment(child,1);
 assert.ok(Math.abs(child.juvenileScale-ancientEntry*2)<1e-9);
 child.age=900000;updateDevelopment(child,1);
 assert.equal(child.juvenileScale,ancientEntry*2);
});

test("Ancient growth lasts 240 real minutes after entry",()=>{
 assert.equal(ANCIENT_GROWTH_DURATION,288000);
 const child={age:288000,parents:[1,2],juvenileScale:.3};
 updateDevelopment(child,1);const entry=child.juvenileScale;
 child.age=432000;updateDevelopment(child,1);
 assert.ok(Math.abs(child.juvenileScale-entry*1.5)<1e-9);
 child.age=576000;updateDevelopment(child,1);
 assert.equal(child.juvenileScale,entry*2);
});

test("transitions are recorded and authored adult scenario scale is preserved",()=>{
 const adult={age:36000,juvenileScale:1};
 updateDevelopment(adult,1);
 assert.equal(adult.developmentStage,"adult");
 assert.equal(adult.juvenileScale,1);
 const child={age:3599,parents:[1,2],juvenileScale:.3};
 updateDevelopment(child,1);child.age=3600;updateDevelopment(child,1);
 assert.deepEqual(child.developmentTransition,{from:"hatchling",to:"juvenile",age:3600});
});

test("developmental flexibility changes the within-stage growth curve, not the clock",()=>{
 const rigid={age:1800,parents:[1,2],traits:{growthEfficiency:1,maturationRate:1,developmentalFlexibility:.5}};
 const flexible={age:1800,parents:[1,2],traits:{growthEfficiency:1,maturationRate:1,developmentalFlexibility:2}};
 updateDevelopment(rigid,1);updateDevelopment(flexible,1);
 assert.equal(rigid.developmentStage,flexible.developmentStage);
 assert.equal(rigid.developmentProgress,flexible.developmentProgress);
 assert.ok(flexible.juvenileScale>rigid.juvenileScale);
});
