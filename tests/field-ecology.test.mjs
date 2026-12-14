import test from "node:test";
import assert from "node:assert/strict";
import {createEnvironment,advanceEnvironment} from "../organisms/environment.js";
import {advanceFieldEcology} from "../organisms/field-ecology.js";

test("plant canopies accumulate local shade without all-to-all scans",()=>{
 const env=createEnvironment(1200,800,31,{cols:24,rows:16});
 const field=env.fields.findIndex(f=>!f.water);
 const x=(field%env.cols+.5)*env.width/env.cols,y=(Math.floor(field/env.cols)+.5)*env.height/env.rows;
 const plants=[{x,y,energy:1,traits:{canopyHeight:1.8},nodes:Array.from({length:18},(_,i)=>({id:i}))}];
 advanceFieldEcology(env,plants,[],1);
 assert.ok(plants[0].localShade>0);
 assert.ok(env.fields[field].canopyShade>0);
 assert.ok(plants[0].localShade<=.92);
});

test("cloud moisture produces rainfall and field wind vectors",()=>{
 const env=createEnvironment(1200,800,32,{cols:24,rows:16});
 for(const f of env.fields)if(!f.water)f.moisture=.2;
 env.clouds=[{id:1,x:500,y:400,vx:0,vy:0,moisture:1}];
 const before=env.fields.reduce((n,f)=>n+f.moisture,0);
 const result=advanceFieldEcology(env,[],[],240);
 const after=env.fields.reduce((n,f)=>n+f.moisture,0);
 assert.ok(result.rainfall>0);
 assert.ok(after>before);
 assert.ok(env.fields.some(f=>Math.abs(f.windX)+Math.abs(f.windY)>0));
});

test("carcass mass loss returns detritus and humus to local soil",()=>{
 const env=createEnvironment(1200,800,33,{cols:24,rows:16});
 const index=env.fields.findIndex(f=>!f.water),x=(index%env.cols+.5)*env.width/env.cols,y=(Math.floor(index/env.cols)+.5)*env.height/env.rows;
 const chunk={x,y,initialMass:1,mass:.5};
 const result=advanceFieldEcology(env,[],[chunk],1);
 assert.ok(result.detritus>.3);
 assert.ok(env.fields[index].detritus>.3);
 assert.ok(env.fields[index].humus>0);
 assert.ok(env.fields[index].detritusBoost>0);
});

test("plant growth reads accumulated shade and detritus from its field",()=>{
 const env=createEnvironment(1200,800,34,{cols:24,rows:16});
 const index=env.fields.findIndex(f=>!f.water),x=(index%env.cols+.5)*env.width/env.cols,y=(Math.floor(index/env.cols)+.5)*env.height/env.rows;
 const plant={x,y,energy:1,traits:{canopyHeight:1.5},nodes:[{id:0}],localShade:0};
 const chunk={x,y,initialMass:2,mass:1};
 advanceFieldEcology(env,[plant],[chunk],1);
 const field=env.fields[index];
 assert.equal(plant.localShade,field.canopyShade);
 assert.equal(plant.localDetritusBoost,field.detritusBoost);
 assert.ok(plant.localDetritusBoost>0);
});
