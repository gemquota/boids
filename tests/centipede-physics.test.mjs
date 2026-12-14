import test from 'node:test';import assert from 'node:assert/strict';import * as p from '../organisms/centipede-physics.js';
import { updateCentipedeBodies } from '../organisms/centipedes.js';
test('procedural segment profiles vary smoothly and remain bounded',()=>{const a=p.organicSegmentProfile(2,12,{bodyRadius:4},17),b=p.organicSegmentProfile(3,12,{bodyRadius:4},17);assert.ok(a.radius>0&&b.radius>0);assert.ok(Math.abs(a.radius-b.radius)<2);});
test('body spline interpolates between articulated points',()=>{const q=p.sampleBodySpline([{x:0,y:0},{x:10,y:10},{x:20,y:0}],.5);assert.ok(q.x>0&&q.x<20);});
test('organic surface samples the body and returns profile',()=>{assert.equal(p.organicBodySurface([{x:0,y:0},{x:10,y:0}],{},0,8).length,8);});
test('appendage gait has alternating phases and foot lift',()=>{assert.notEqual(p.appendagePose({x:0,y:0},1,1,0).phase,p.appendagePose({x:0,y:0},1,-1,0).phase);});
test('circle contact detects overlap and separates non-overlap',()=>{assert.ok(p.circleContact({x:0,y:0,radius:2},{x:3,y:0,radius:2}));assert.equal(p.circleContact({x:0,y:0,radius:1},{x:4,y:0,radius:1}),null);});
test('circle impulse separates bodies and changes velocity',()=>{const a={x:0,y:0,radius:2,mass:1,vx:1,vy:0},b={x:3,y:0,radius:2,mass:1,vx:-1,vy:0};p.resolveCircleContact(a,b);assert.ok(a.x<0&&b.x>3);assert.ok(a.vx<b.vx);});
test('circle-segment collision computes nearest point',()=>{assert.ok(p.circleSegmentContact({x:5,y:1,radius:1},{ax:0,ay:0,bx:10,by:0,radius:1}));});
test('terrain contact projects body out of ground',()=>{const b={x:0,y:0,z:0,radius:2,vx:0,vy:0};assert.equal(p.resolveTerrainContact(b,()=>({height:1,slopeX:.2})),1);assert.ok(b.z>=3);});
test('plant contact bends plant and displaces organism',()=>{const a={x:0,y:0,radius:2,vx:1,vy:0},plant={x:2,y:0,radius:2,softness:.5};assert.ok(p.resolvePlantContact(a,plant));assert.notEqual(plant.bendX,undefined);});
test('segment broadphase excludes adjacent self segments',()=>{const bodies=[{points:[{x:0,y:0},{x:1,y:0},{x:2,y:0}]},{points:[{x:0,y:0}]}];assert.ok(p.segmentCollisionPairs(bodies,8).length>0);});
test('impact damage has a threshold',()=>{assert.equal(p.contactDamage(.2),0);assert.ok(p.contactDamage(2)>0);});

test('articulated trailing segments project away from water while retaining the body chain',()=>{
 const agent={id:7,x:50,y:50,vx:1,vy:0,radius:2,mass:1,massScale:1,segments:3,traits:{bodyFlexibility:1},segmentTrail:[{x:50,y:50},{x:45,y:50},{x:40,y:50}]};
 updateCentipedeBodies([agent],{width:100,height:100,iterations:4,terrainAt:(x)=>({water:x<49}),projectToLand:()=>({x:50,y:50}),terrainProjection:.72});
 assert.equal(agent.bodySegments.length,3);
 assert.ok(agent.bodySegments.slice(1).every(point=>point.x>=49));
});

test('head-on articulated contacts separate both authoritative heads',()=>{const a={id:1,x:0,y:0,vx:1,vy:0,radius:5,mass:1,massScale:1,segments:1,traits:{bodyFlexibility:1},segmentTrail:[{x:0,y:0}]},b={id:2,x:7,y:0,vx:-1,vy:0,radius:5,mass:1,massScale:1,segments:1,traits:{bodyFlexibility:1},segmentTrail:[{x:7,y:0}]};updateCentipedeBodies([a,b],{iterations:1,tick:1});assert.ok(a.x<b.x);assert.ok(b.x-a.x>7);});
test('segment impacts seed bounded travelling collision waves',()=>{const a={id:1,x:0,y:0,vx:1,vy:0,radius:5,mass:2,massScale:1,segments:5,traits:{bodyFlexibility:1},segmentTrail:Array.from({length:8},(_,i)=>({x:-i*3,y:0}))},b={id:2,x:0,y:2,vx:-1,vy:0,radius:5,mass:2,massScale:1,segments:5,traits:{bodyFlexibility:1},segmentTrail:Array.from({length:8},(_,i)=>({x:-i*3,y:2}))};updateCentipedeBodies([a,b],{iterations:1,tick:2});assert.ok((a.collisionWaves?.length||0)>0);assert.ok(a.collisionWaves.length<=8);});

import { CONTACT_MATERIALS, combineContactMaterials, createContactRecord, solveContactImpulse } from '../organisms/contact-physics.js';

test('shared contact records normalize normals and preserve contact metadata',()=>{
 const c=createContactRecord({bodyA:4,bodyB:9,point:{x:12,y:7},normal:{x:3,y:4},penetration:2.5,tick:31,materialA:'chitin',materialB:'plantStem'});
 assert.deepEqual(c.normal,{x:.6,y:.8});
 assert.equal(c.bodyA,4);assert.equal(c.bodyB,9);assert.equal(c.tick,31);
 assert.equal(c.penetration,2.5);assert.equal(c.materialA,'chitin');
});

test('contact material mixing produces bounded pair properties',()=>{
 const mixed=combineContactMaterials('chitin','foliage');
 assert.ok(mixed.restitution>=0&&mixed.restitution<=1);
 assert.ok(mixed.friction>0&&mixed.friction<=2);
 assert.ok(mixed.compliance>=CONTACT_MATERIALS.chitin.compliance);
});

test('shared impulse solver resolves normal and friction impulses with angular mass',()=>{
 const c=createContactRecord({normal:{x:1,y:0},relativeVelocity:{x:-2,y:1},materialA:'chitin',materialB:'chitin'});
 const result=solveContactImpulse(c,{relativeVelocity:{x:-2,y:1},leverA:{x:0,y:1},leverB:{x:0,y:-1},inverseMassA:1,inverseMassB:1,inverseInertiaA:1,inverseInertiaB:1,restitution:.28,friction:.32});
 assert.ok(result.normalImpulse>0);
 assert.ok(result.tangentImpulse<0);
 assert.ok(Math.abs(result.tangentImpulse)<=result.normalImpulse*.32+1e-9);
 assert.ok(result.impulse.x>0&&result.impulse.y<0);
 assert.equal(c.normalImpulse,result.normalImpulse);
});

test('separating contacts do not create an impulse without penetration bias',()=>{
 const c=createContactRecord({normal:{x:1,y:0},relativeVelocity:{x:2,y:0}});
 const result=solveContactImpulse(c,{inverseMassA:1,inverseMassB:1});
 assert.equal(result.normalImpulse,0);assert.equal(result.tangentImpulse,0);
});

test('penetration bias stabilizes shallow overlap without unbounded impulse',()=>{
 const c=createContactRecord({normal:{x:1,y:0},penetration:1,relativeVelocity:{x:1,y:0}});
 const result=solveContactImpulse(c,{inverseMassA:1,inverseMassB:1,penetrationBias:.025});
 assert.ok(result.normalImpulse>0&&result.normalImpulse<.1);
});
