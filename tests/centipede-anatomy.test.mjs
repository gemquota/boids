import test from 'node:test';
import assert from 'node:assert/strict';
import { centipedeAppendageGeometry, metachronalLegPose, applyCentipedeFootTraction } from '../organisms/centipede-anatomy.js';
import { TRAIT_KEYS } from '../organisms/genetics.js';

function makeAgent(overrides = {}) {
  return {
    id: 4, x: 20, y: 30, vx: 1, vy: 0, segments: 6, massScale: 1,
    radius: 2, phenotype: { radius: 2 },
    traits: { legLength: 1, antennaLength: 1 },
    bodySegments: Array.from({ length: 6 }, (_, i) => ({
      x: 20 - i * 1.2, y: 30, angle: Math.PI
    })),
    ...overrides
  };
}

test('walking legs are paired on each trunk segment behind the head', () => {
  const anatomy = centipedeAppendageGeometry(makeAgent(), 100);
  assert.equal(anatomy.legs.length, 10);
  for (let segment = 1; segment < 6; segment++) {
    const pair = anatomy.legs.filter(leg => leg.segment === segment);
    assert.deepEqual(pair.map(leg => leg.side), [-1, 1]);
    assert.equal(pair[0].points.length, 4);
    assert.equal(pair[1].points.length, 4);
  }
});

test('leg phases form a travelling wave and change over time', () => {
  const agent = makeAgent();
  const first = centipedeAppendageGeometry(agent, 10).legs;
  const later = centipedeAppendageGeometry(agent, 20).legs;
  assert.notEqual(first[0].stride, first[2].stride);
  assert.notEqual(first[0].stride, later[0].stride);
});

test('leg and antenna lengths respond to inherited traits', () => {
  const short = centipedeAppendageGeometry(makeAgent({ traits: { legLength: 0.6, antennaLength: 0.6 } }));
  const long = centipedeAppendageGeometry(makeAgent({ traits: { legLength: 1.8, antennaLength: 1.8 } }));
  assert.ok(Math.abs(long.legs[0].points[3][1]) > Math.abs(short.legs[0].points[3][1]));
  assert.ok(Math.abs(long.antennae[0].points[3][0]) > Math.abs(short.antennae[0].points[3][0]));
});

test('head has paired antennae and a separate pair of forcipules', () => {
  const anatomy = centipedeAppendageGeometry(makeAgent());
  assert.deepEqual(anatomy.antennae.map(part => part.side), [-1, 1]);
  assert.deepEqual(anatomy.forcipules.map(part => part.side), [-1, 1]);
});

test('dead organisms do not produce active appendage geometry', () => {
  const anatomy = centipedeAppendageGeometry(makeAgent({ dead: true }));
  assert.equal(anatomy.legs.length, 0);
  assert.equal(anatomy.antennae.length, 0);
  assert.equal(anatomy.eyes.length, 0);
});

test('new anatomy genes are appended without shifting existing chromosome trait loci', () => {
  assert.equal(TRAIT_KEYS.indexOf('aggression'), 8);
  assert.deepEqual(TRAIT_KEYS.slice(34, 37), ['legLength', 'antennaLength', 'bodyFlexibility']);
  assert.deepEqual(TRAIT_KEYS.slice(37), ['bodyLength','bodyWidth','bodyHeight','segmentCount','segmentSize','segmentUniformity','segmentSpacing','headSize','tailLength','exoskeletonThickness','armourCoverage','growthEfficiency','maturationRate','developmentalFlexibility','regionalGrowth','legCount','legThickness','legCurvature','legSpacing','antennaThickness','eyeCount','eyeSize','pigmentSaturation','pigmentLightness','pigmentContrast','patternComplexity','stripeDensity','spotDensity','countershading','iridescence','bioluminescence','fluorescence','warningColour','camouflage','seasonalColourShift','maximumLength','metabolicEfficiency','maintenanceEfficiency','locomotorEfficiency','repairEfficiency','regenerationRate','regenerationCapacity','energyReserve','reproductiveInvestment','mateSelectivity','geneticCompatibility','fertilisationEfficiency','eggSize','eggshellThickness','eggProtection','broodSynchrony','juvenileGrowth','juvenileIndependence','infantAttachment','broodCohesion','reproductiveLongevity','sexualDimorphism','nestConstruction','nestDefence','offspringRecognition','geneticDiversityPreference']);
});

test('metachronal gait has a planted stance and lifted recovery swing',()=>{
 const stance=metachronalLegPose(0);
 const lateStance=metachronalLegPose(Math.PI*0.8);
 const swing=metachronalLegPose(Math.PI*1.5);
 assert.equal(stance.footContact,true);
 assert.equal(lateStance.footContact,true);
 assert.equal(stance.lift,0);
 assert.equal(swing.footContact,false);
 assert.ok(swing.lift>0);
 assert.ok(stance.stride>lateStance.stride);
});

test('stance feet retain world anchors and generate bounded opposing traction',()=>{
 const agent=makeAgent({id:0,vx:1,segments:6,bodySegments:Array.from({length:6},(_,i)=>({x:20-i*1.2,y:30,angle:Math.PI}))});
 // Tick 3 places the first left leg in stance for this deterministic gait.
 applyCentipedeFootTraction(agent,3,1);
 const before=agent.vx;
 agent.x+=10;
 for(const point of agent.bodySegments)point.x+=10;
 const result=applyCentipedeFootTraction(agent,4,1);
 assert.ok(result.contacts>0);
 assert.ok(result.force>0&&result.force<=.32);
 assert.ok(agent.vx<before);
});
test('swing releases foot anchors and water cannot create traction',()=>{
 const agent=makeAgent({id:0});
 applyCentipedeFootTraction(agent,3,1);
 const count=Object.keys(agent.footAnchors).length;
 assert.ok(count>0);
 applyCentipedeFootTraction(agent,20,1,()=>({water:true}));
 assert.equal(Object.keys(agent.footAnchors).length,0);
});
test('foot traction remains bounded for large dt and resets when body size changes',()=>{
 const agent=makeAgent({id:0});
 applyCentipedeFootTraction(agent,3,1);
 agent.bodySegments.forEach(point=>point.x+=1000);
 const result=applyCentipedeFootTraction(agent,4,100);
 assert.ok(result.force<=.32);
 agent.segments=4;
 applyCentipedeFootTraction(agent,5,1);
 assert.equal(agent.footAnchorSegments,4);
});

test('stationary centipedes hold their legs still regardless of simulation tick',()=>{
 const agent=makeAgent({vx:0,vy:0});
 const first=centipedeAppendageGeometry(agent,10).legs,later=centipedeAppendageGeometry(agent,10000).legs;
 assert.equal(first.length,later.length);
 for(let i=0;i<first.length;i++)assert.deepEqual(later[i].points,first[i].points);
 assert.ok(first.every(leg=>leg.lift===0&&leg.stride===0&&leg.stance));
});
test('stationary centipedes do not receive residual foot traction',()=>{
 const agent=makeAgent({vx:0,vy:0});
 applyCentipedeFootTraction(agent,10,1);
 agent.footAnchors={0:{x:0,y:0}};
 const result=applyCentipedeFootTraction(agent,100,1);
 assert.equal(result.force,0);assert.equal(result.contacts,0);
 assert.equal(Object.keys(agent.footAnchors).length,0);
});
test('walking legs are modestly shorter and remain evenly paired on every segment',()=>{
 const normal=centipedeAppendageGeometry(makeAgent({traits:{legLength:1,antennaLength:1}}));
 const unshortened=centipedeAppendageGeometry(makeAgent({traits:{legLength:1/0.88,antennaLength:1}}));
 assert.equal(normal.legs.length,10);
 assert.ok(Math.abs(normal.legs[0].points[3][1])<Math.abs(unshortened.legs[0].points[3][1]));
});

test('appendage and eye genes produce visible anatomy differences', () => {
  const baseline = centipedeAppendageGeometry(makeAgent());
  const evolved = centipedeAppendageGeometry(makeAgent({
    traits: { legLength: 1, antennaLength: 1, legCount: 2, legThickness: 1.8,
      legCurvature: 1.8, legSpacing: 1.6, antennaThickness: 1.8, eyeCount: 3, eyeSize: 1.8 }
  }));
  assert.equal(baseline.legs.length, 10);
  assert.equal(evolved.legs.length, 20);
  assert.ok(evolved.legs[0].thickness > baseline.legs[0].thickness);
  assert.ok(evolved.antennae[0].thickness > baseline.antennae[0].thickness);
  assert.equal(baseline.eyes.length, 2);
  assert.equal(evolved.eyes.length, 6);
  assert.ok(evolved.eyes[0].radius > baseline.eyes[0].radius);
  assert.notDeepEqual(evolved.legs[0].points, baseline.legs[0].points);
});
