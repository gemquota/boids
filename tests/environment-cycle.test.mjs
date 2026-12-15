import test from "node:test";
import assert from "node:assert/strict";
import { createEnvironment, dawnClock, advanceEnvironment, sampleEnvironment } from "../organisms/environment.js";

test("environment uses a six-minute simulated day at 20 ticks per second", () => {
  const env = createEnvironment(1000, 700, 31);
  assert.equal(env.dayLength, 7200);
  assert.equal(env.seasonLength, 36000);
  assert.equal(dawnClock(), 1800);
  assert.equal(dawnClock(env.dayLength), 1800);

  advanceEnvironment(env, 7200);
  assert.equal(env.day, 1);
  assert.equal(env.year, 0);
});

test("season duration preserves five simulated days", () => {
  const env = createEnvironment(1000, 700, 31);
  advanceEnvironment(env, env.seasonLength);
  assert.equal(env.season, 1);
  assert.equal(env.year, 0);
  advanceEnvironment(env, env.seasonLength * 3);
  assert.equal(env.year, 1);
});

test("environment sampling uses the configured day length", () => {
  const env = createEnvironment(1000, 700, 31);
  env.clock = 0;
  const midnight = sampleEnvironment(env, 500, 350);
  env.clock = env.dayLength / 2;
  const midday = sampleEnvironment(env, 500, 350);
  assert.equal(midnight.daylight, 0);
  assert.ok(midday.daylight > 0.99);
});
