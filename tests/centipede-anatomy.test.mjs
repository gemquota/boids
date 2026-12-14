import test from 'node:test';
import assert from 'node:assert/strict';
import { centipedeAppendageGeometry, metachronalLegPose } from '../organisms/centipede-anatomy.js';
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
});

test('new anatomy genes are appended without shifting existing chromosome trait loci', () => {
  assert.equal(TRAIT_KEYS.indexOf('aggression'), 8);
  assert.deepEqual(TRAIT_KEYS.slice(-3), ['legLength', 'antennaLength', 'bodyFlexibility']);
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
