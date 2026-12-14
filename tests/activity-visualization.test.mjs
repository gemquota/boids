import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITY_VISUAL_CATALOG, deriveActivitySignals, drawActivityVisualization } from '../organisms/activity-visualization.js';
test('catalogue has unique ids and source descriptions',()=>{const ids=ACTIVITY_VISUAL_CATALOG.map(x=>x.id);assert.equal(new Set(ids).size,ids.length);assert.ok(ACTIVITY_VISUAL_CATALOG.every(x=>x.label&&x.group&&x.source&&x.shape&&x.status));});
test('live feeding, drinking and huddling states map to activity signals',()=>{for(const activity of ['feeding','drinking','huddling'])assert.ok(deriveActivitySignals({activity,energy:1,thirst:0}).some(s=>s.id===activity));});
test('physiological indicators derive from authoritative agent fields',()=>{const s=deriveActivitySignals({energy:.1,thirst:1,health:.3,injury:.8,thermalStress:.8,energy:0});const ids=s.map(x=>x.id);assert.ok(ids.includes('injury')&&ids.includes('low-energy')&&ids.includes('thirst')&&ids.includes('thermal-stress'));});
test('collision and movement indicators reflect physical state',()=>{const s=deriveActivitySignals({vx:1,vy:0,impactFlash:{tick:10,impulse:1},energy:1,health:1});assert.ok(s.some(x=>x.id==='collision')&&s.some(x=>x.id==='locomotion'));});
test('dead state suppresses all other signals',()=>{assert.deepEqual(deriveActivitySignals({dead:true,energy:0,activity:'feeding'}),[{id:'death',strength:1}]);});
test('future catalogue entries are documented but not fabricated as live state',()=>{const s=deriveActivitySignals({activity:null,energy:1,health:1});assert.ok(!s.some(x=>['mating','hunting','fusing','probing'].includes(x.id)));});

test('compact radial HUD never sends a negative radius to canvas arc()',()=>{
 const calls=[];
 const ctx=new Proxy({},{
  get(target,key){
   if(key==='arc')return(_x,_y,r)=>{calls.push(r);assert.ok(Number.isFinite(r)&&r>=0,`invalid arc radius: ${r}`);};
   if(key==='measureText')return()=>({width:0});
   return target[key]??(()=>{});
  },
  set(target,key,value){target[key]=value;return true;}
 });
 drawActivityVisualization(ctx,{id:1,x:0,y:0,radius:.5,vx:.1,vy:.1,energy:.2,thirst:1,health:.3,age:100,mood:-.8},10,{scale:.7,enabled:true});
 assert.ok(calls.length>0);
});

test('radial HUD grows and remains a fixed screen size across the full zoom range',()=>{
 const firstRingRadiusAt=zoom=>{
  const radii=[];
  const ctx=new Proxy({},{
   get(target,key){
    if(key==='arc')return(_x,_y,r)=>radii.push(r);
    return target[key]??(()=>{});
   },
   set(target,key,value){target[key]=value;return true;}
  });
  drawActivityVisualization(ctx,{id:7,x:0,y:0,radius:3,vx:0,vy:0,activity:'feeding',energy:1,health:1,thirst:0},20,{scale:zoom,enabled:true});
  assert.ok(radii.length>0);
  return radii[0]*zoom;
 };
 const sizes=[.05,.2,.7,1,4].map(firstRingRadiusAt);
 for(const size of sizes)assert.ok(Math.abs(size-sizes[0])<1e-8,JSON.stringify(sizes));
 assert.ok(sizes[0]>=16, `HUD ring should be visibly larger in screen pixels: ${sizes[0]}`);
});
