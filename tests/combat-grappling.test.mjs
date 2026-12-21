import test from "node:test";
import assert from "node:assert/strict";
import {
  createGrappleState, startBackMount, recordMountedVictimThrash,
  struggleAgainstMount, advanceMountedAttack, applyMountWallScrape, releaseBackMount,
  startMutualRoll, wrenchMutualRoll, startJawLatch, wrenchJawLatch, resolveGrappleDash
} from "../combat/grappling.js";

test("back mount creates reciprocal rider and victim state", () => {
  const result = startBackMount(createGrappleState(), 10, 20, { phase: "scramble", tick: 5 });
  assert.equal(result.status, "started");
  assert.equal(result.state.riders["10"].victimId, "20");
  assert.equal(result.state.mounts["20"].attackerId, "10");
  assert.equal(result.state.mounts["20"].phase, "scramble");
  assert.equal(result.commands[0].type, "back-mount-start");
});

test("back mount rejects occupied participants and invalid phases", () => {
  const initial = startBackMount(createGrappleState(), 1, 2).state;
  assert.equal(startBackMount(initial, 3, 2).status, "locked");
  assert.equal(startBackMount(initial, 1, 3).status, "locked");
  assert.equal(startBackMount(initial, 3, 4, { phase: "teleport" }).status, "invalid");
});

test("alternating victim turns accumulate extra escape progress", () => {
  let state = startBackMount(createGrappleState(), 1, 2, { phase: "coiling" }).state;
  const first = recordMountedVictimThrash(state, 2, 0.1);
  const second = recordMountedVictimThrash(first.state, 2, 0);
  assert.ok(second.shakeProgress > first.shakeProgress);
  assert.equal(second.state.mounts["2"].turnFlips, 1);
});

test("rider attacks advance scramble to coiling to neck bite and emit damage commands", () => {
  let state = startBackMount(createGrappleState(), 1, 2).state;
  const first = advanceMountedAttack(state, 1, { attackPower: 2 });
  assert.equal(first.status, "gnawing");
  assert.equal(first.state.mounts["2"].phase, "coiling");
  assert.equal(first.commands[0].data.amount, 28);
  state = first.state;
  const second = advanceMountedAttack(state, 1, { attackPower: 1 });
  assert.equal(second.state.mounts["2"].coilProgress, 34);
  const third = advanceMountedAttack(second.state, 1);
  assert.equal(third.state.mounts["2"].coilProgress, 68);
  const fourth = advanceMountedAttack(third.state, 1);
  assert.equal(fourth.state.mounts["2"].phase, "neckBite");
  assert.equal(fourth.state.mounts["2"].latched, true);
});

test("victim can knock off a rider during scramble or escape by accumulating shake", () => {
  let state = startBackMount(createGrappleState(), 1, 2).state;
  const instant = struggleAgainstMount(state, 2);
  assert.equal(instant.status, "escaped");
  assert.equal(Object.keys(instant.state.mounts).length, 0);
  assert.equal(Object.keys(instant.state.riders).length, 0);

  state = startBackMount(createGrappleState(), 1, 2, { phase: "neckBite" }).state;
  const first = struggleAgainstMount(state, 2, { inputGain: 80 });
  assert.equal(first.status, "struggling");
  const second = struggleAgainstMount(first.state, 2, { inputGain: 80 });
  assert.equal(second.status, "escaped");
  assert.equal(second.commands.at(-1).type, "back-mount-release");
});

test("wall scrapes build escape progress and release the rider at threshold", () => {
  let state = startBackMount(createGrappleState(), 1, 2, { phase: "neckBite" }).state;
  const first = applyMountWallScrape(state, 2, { attackPower: 2 });
  assert.equal(first.status, "scraping");
  assert.equal(first.commands[0].data.amount, 52);
  const second = applyMountWallScrape(first.state, 2);
  assert.equal(second.status, "scraping");
  const third = applyMountWallScrape(second.state, 2);
  assert.equal(third.status, "escaped");
});

test("release works from either side and clears both reciprocal records", () => {
  let state = startBackMount(createGrappleState(), 1, 2).state;
  const released = releaseBackMount(state, 1, false);
  assert.equal(Object.keys(released.state.riders).length, 0);
  assert.equal(Object.keys(released.state.mounts).length, 0);
  assert.equal(released.commands[0].data.throwAway, false);
});

test("mutual-roll leverage can reverse into a coiling back mount", () => {
  let state = startMutualRoll(createGrappleState(), 1, 2, { leverage: 62, direction: { x: 0, y: 1 } }).state;
  const wrench = wrenchMutualRoll(state, 1, { attackPower: 2 });
  assert.equal(wrench.leverage, 75);
  assert.equal(wrench.commands[0].data.amount, 13);
  const reversal = resolveGrappleDash(wrench.state, 1);
  assert.equal(reversal.status, "reversal-mount");
  assert.equal(reversal.state.mounts["2"].phase, "coiling");
  assert.equal(reversal.state.riders["1"].victimId, "2");
});

test("mandible-lock leverage resolves into a throw or clean break", () => {
  let state = startJawLatch(createGrappleState(), 1, 2, 50).state;
  const wrench = wrenchJawLatch(state, 1, { attackPower: 2 });
  assert.equal(wrench.leverage, 64);
  assert.equal(wrench.commands[0].data.amount, 15);
  const thrown = resolveGrappleDash(wrench.state, 1, { heading: Math.PI / 2, kind: "jaw" });
  assert.equal(thrown.status, "throw");
  assert.equal(thrown.commands[0].type, "grapple-throw");
  assert.equal(thrown.commands[0].data.stunFrames, 65);

  state = startJawLatch(createGrappleState(), 1, 2, 50).state;
  const breakaway = resolveGrappleDash(state, 2, { kind: "jaw" });
  assert.equal(breakaway.status, "break");
  assert.equal(breakaway.commands[0].type, "grapple-break");
});

test("grapple state clears both sides after mutual-roll and jaw-lock resolution", () => {
  let roll = startMutualRoll(createGrappleState(), 1, 2).state;
  roll = resolveGrappleDash(roll, 1, { kind: "roll" }).state;
  assert.equal(Object.keys(roll.rolls).length, 0);
  let jaw = startJawLatch(createGrappleState(), 3, 4).state;
  jaw = resolveGrappleDash(jaw, 3, { kind: "jaw" }).state;
  assert.equal(Object.keys(jaw.jawLatches).length, 0);
});

test("grapple modes reject cross-conflicts between mounts, rolls and jaw latches", () => {
  let state = startMutualRoll(createGrappleState(), 1, 2).state;
  assert.equal(startBackMount(state, 1, 3).status, "locked");
  assert.equal(startJawLatch(state, 1, 3).status, "locked");
  state = startJawLatch(createGrappleState(), 4, 5).state;
  assert.equal(startMutualRoll(state, 4, 6).status, "locked");
  assert.equal(startBackMount(state, 4, 6).status, "locked");
  state = startBackMount(createGrappleState(), 7, 8).state;
  assert.equal(startMutualRoll(state, 7, 9).status, "locked");
  assert.equal(startJawLatch(state, 7, 9).status, "locked");
});
