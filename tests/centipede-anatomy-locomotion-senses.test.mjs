import test from "node:test";
import assert from "node:assert/strict";
import { metachronalLegPose, centipedeAppendageGeometry, applyCentipedeFootTraction } from "../organisms/centipede-anatomy.js";
import { advanceGroundedFoot, buildGroundedLegTargets, groundedLegRenderSegments, centipedeGaitParameters } from "../organisms/centipede-locomotion.js";
import { sampleCentipedeAntennae, centipedeAntennaReflex } from "../organisms/centipede-senses.js";
import { neuralSenseVector } from "../organisms/senses.js";

test("metachronal gait alternates planted stance and lifted recovery", () => {
  const stance = metachronalLegPose(0.2);
  const swing = metachronalLegPose(5.2);
  assert.equal(stance.footContact, true);
  assert.equal(stance.lift, 0);
  assert.equal(swing.footContact, false);
  assert.ok(swing.lift > 0);
});

test("appendage geometry scales with body segments and remains finite", () => {
  const agent = {
    id: 7, x: 10, y: 20, vx: 1, vy: 0, radius: 3, segments: 12,
    traits: { legCount: 2, legLength: 1.2, antennaLength: 1.1 },
    bodySegments: Array.from({ length: 12 }, (_, i) => ({ x: 10 - i * 2, y: 20, angle: 0 }))
  };
  const geometry = centipedeAppendageGeometry(agent, 30);
  assert.equal(geometry.legs.length, 11 * 2 * 2);
  assert.equal(geometry.antennae.length, 2);
  assert.equal(geometry.forcipules.length, 2);
  assert.ok(geometry.legs.every(leg => leg.points.flat().every(Number.isFinite)));
});

test("grounded feet sample terrain height and retain a planted anchor", () => {
  const terrain = (x, y) => ({ height: x * 0.01 + y * 0.02, slopeX: 1, slopeY: 2, traction: 0.7, material: "rock" });
  const first = advanceGroundedFoot({
    anchor: { x: 10, y: 20 }, heading: 0, side: 1, phase: 0.1,
    sampleTerrain: terrain, strideLength: 2
  });
  const second = advanceGroundedFoot({
    anchor: { x: 100, y: 100 }, heading: 0, side: 1, phase: 0.2,
    previous: first, sampleTerrain: terrain, strideLength: 2
  });
  assert.equal(second.x, first.x);
  assert.equal(second.y, first.y);
  assert.ok(Number.isFinite(second.z));
  assert.equal(second.material, "rock");
  assert.ok(second.normal.z > 0);
});

test("grounded leg target builder creates paired terrain-aware targets", () => {
  const feet = buildGroundedLegTargets({
    segments: [{ x: 5, y: 6, angle: 0, radius: 2 }, { x: 2, y: 6, angle: 0, radius: 2 }],
    tick: 3, sampleTerrain: () => ({ height: 4, traction: 0.9 })
  });
  assert.equal(feet.length, 4);
  assert.ok(feet.every(foot => Number.isFinite(foot.z) && foot.hip && foot.knee));
});

test("antennae report bilateral contact and a bounded chemical gradient", () => {
  const agent = { id: 1, x: 0, y: 0, vx: 1, vy: 0, traits: { antennaLength: 1 } };
  const targets = [
    { id: 2, x: 8, y: -1, radius: 3, kind: "centipede" },
    { id: -1, x: 12, y: 2, radius: 4, kind: "plant", traits: { leafSize: 2 } }
  ];
  const inputs = sampleCentipedeAntennae(agent, targets, { range: 28, dt: 1 });
  assert.equal(inputs.length, 4);
  assert.ok(inputs.every(value => Number.isFinite(value) && value >= -1 && value <= 1));
  assert.ok(inputs[0] > 0);
  assert.ok(agent.chemicalMemory);
});

test("antenna reflex steers away from stronger contact without changing genome inputs", () => {
  const agent = { x: 0, y: 0, vx: 1, vy: 0, antennaInputs: [0.9, 0.1, 0, 0] };
  const reflex = centipedeAntennaReflex(agent);
  assert.ok(reflex.turn > 0);
  assert.ok(reflex.turn <= 0.22);
  assert.ok(reflex.thrustScale < 1 && reflex.thrustScale >= 0.72);
  assert.equal(neuralSenseVector(agent, 4).length, 36);
});

test("stance traction ignores water and keeps independent anchors for paired legs", () => {
  const agent = {
    id: 4, x: 0, y: 0, vx: 1, vy: 0, radius: 2, segments: 8,
    traits: { legCount: 2 }, massScale: 1,
    bodySegments: Array.from({ length: 8 }, (_, i) => ({ x: -i * 2, y: 0, angle: 0 }))
  };
  const dry = () => ({ traction: 0.8, water: false });
  const first = applyCentipedeFootTraction(agent, 0, 1, dry);
  assert.equal(first.contacts, 0);
  const keys = Object.keys(agent.footAnchors);
  assert.ok(keys.length >= 2);
  const pairedCount = keys.length;
  const wet = () => ({ traction: 0.05, water: true });
  const second = applyCentipedeFootTraction(agent, 1, 1, wet);
  assert.equal(second.contacts, 0);
  assert.equal(Object.keys(agent.footAnchors).length, 0);
  assert.ok(pairedCount > 0);
});


test("render geometry uses sampled planted feet and rejects malformed targets", () => {
  const feet = buildGroundedLegTargets({
    segments: [{ x: 5, y: 6, angle: 0, radius: 2 }, { x: 2, y: 6, angle: 0, radius: 2 }],
    tick: 3, sampleTerrain: () => ({ height: 4, traction: 0.9, material: "rock" })
  });
  const agent = { dead: false, groundedFeet: feet };
  const render = groundedLegRenderSegments(agent);
  assert.equal(render.length, 4);
  assert.ok(render.every(leg => leg.material === "rock" && Number.isFinite(leg.height)));
  assert.deepEqual(render[0].foot, { x: feet[0].x, y: feet[0].y });
  agent.groundedFeet.push({ x: NaN, y: 0, z: 0, hip: {}, knee: {} });
  assert.equal(groundedLegRenderSegments(agent).length, 4);
  assert.deepEqual(groundedLegRenderSegments({ dead: true, groundedFeet: feet }), []);
});


test("grounded stance anchors transmit traction when the body moves over planted feet", () => {
  const agent = {
    id: 41, x: 0, y: 0, vx: 1, vy: 0, radius: 2, segments: 2,
    bodySegments: [{ x: 0, y: 0 }, { x: -2, y: 0 }],
    groundedFeet: [
      { segmentIndex: 0, side: -1, planted: true, x: 0, y: -2, hip: { x: 0, y: 0 }, traction: 0.9 },
      { segmentIndex: 0, side: 1, planted: true, x: 0, y: 2, hip: { x: 0, y: 0 }, traction: 0.9 }
    ]
  };
  const terrain = () => ({ water: false, traction: 0.9 });
  const touchdown = applyCentipedeFootTraction(agent, 0, 1, terrain);
  assert.equal(touchdown.contacts, 0);
  agent.groundedFeet = agent.groundedFeet.map(foot => ({
    ...foot, hip: { x: 1, y: 0 }
  }));
  agent.bodySegments[0].x = 1;
  const stance = applyCentipedeFootTraction(agent, 1, 1, terrain);
  assert.equal(stance.contacts, 2);
  assert.ok(stance.force > 0);
  assert.ok(agent.vx < 1, "planted feet should resist body slip");
});


test("gait cadence and stride respond to locomotion speed and leg-speed genes", () => {
  const still = centipedeGaitParameters({ vx: 0, vy: 0, traits: { legSpeed: 1 } });
  const moving = centipedeGaitParameters({ vx: 2, vy: 0, traits: { legSpeed: 1 } });
  const fastGene = centipedeGaitParameters({ vx: 2, vy: 0, traits: { legSpeed: 1.5 } });
  assert.ok(moving.gaitFrequency > still.gaitFrequency);
  assert.ok(moving.strideLength > still.strideLength);
  assert.ok(fastGene.gaitFrequency > moving.gaitFrequency);
  assert.ok([still, moving, fastGene].every(g => g.stanceRatio >= 0.58 && g.stanceRatio <= 0.72));
});


test("paired legs render with articulated outward knee bends", () => {
  const feet = buildGroundedLegTargets({
    segments: [{ x: 0, y: 0, angle: 0, radius: 2 }], tick: 0,
    sampleTerrain: () => ({ height: 0, traction: 0.8 })
  });
  const left = feet.find(foot => foot.side === -1);
  const right = feet.find(foot => foot.side === 1);
  const midpoint = foot => ({ x: (foot.hip.x + foot.x) / 2, y: (foot.hip.y + foot.y) / 2 });
  assert.ok(left.knee.y < midpoint(left).y);
  assert.ok(right.knee.y > midpoint(right).y);
  assert.ok(Math.abs(left.knee.y - midpoint(left).y) > 0.3);
});


test("feet do not remain planted or retain stale anchors while over water", () => {
  const water = () => ({ height: 2, traction: 0.05, material: "water", water: true });
  const first = advanceGroundedFoot({ anchor: { x: 0, y: 0 }, heading: 0, side: 1, phase: 0.1, sampleTerrain: water, strideLength: 2, lateralOffset: 1, liftHeight: 0.5 });
  assert.equal(first.planted, false);
  assert.equal(first.water, true);
  const next = advanceGroundedFoot({ anchor: { x: 3, y: 0 }, heading: 0.2, side: 1, phase: 0.2, previous: first, sampleTerrain: water, strideLength: 2, lateralOffset: 1, liftHeight: 0.5 });
  assert.equal(next.planted, false);
  assert.ok(Math.hypot(next.x - first.x, next.y - first.y) > 1);
  assert.equal(next.material, "water");
});


test("swing touchdown target follows a turning segment instead of remaining stale", () => {
  const terrain=()=>({height:0,traction:0.8,material:"soil"});
  const planted=advanceGroundedFoot({anchor:{x:0,y:0},heading:0,side:1,phase:0.5,stanceRatio:0.6,sampleTerrain:terrain,strideLength:4,lateralOffset:1});
  const swing=advanceGroundedFoot({anchor:{x:2,y:0},heading:0,side:1,phase:0.7,stanceRatio:0.6,previous:planted,sampleTerrain:terrain,strideLength:4,lateralOffset:1});
  const turning=advanceGroundedFoot({anchor:{x:4,y:0},heading:Math.PI/2,side:1,phase:0.82,stanceRatio:0.6,previous:swing,sampleTerrain:terrain,strideLength:4,lateralOffset:1});
  assert.ok(Math.hypot(turning.swingTarget.x-swing.swingTarget.x,turning.swingTarget.y-swing.swingTarget.y)>1);
  assert.ok(Number.isFinite(turning.x)&&Number.isFinite(turning.y));
});

test("slope sampling produces a normalized foot surface normal", () => {
  const foot=advanceGroundedFoot({anchor:{x:0,y:0},phase:0.1,sampleTerrain:()=>({height:3,slopeX:0.4,slopeY:-0.2})});
  assert.ok(foot.normal.x<0&&foot.normal.y>0&&foot.normal.z>0);
  assert.ok(Math.abs(Math.hypot(foot.normal.x,foot.normal.y,foot.normal.z)-1)<1e-9);
});
