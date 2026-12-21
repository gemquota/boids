import test from "node:test";
import assert from "node:assert/strict";
import { createHabitat } from "../organisms/ecology.js";
import { advanceFieldEcology } from "../organisms/field-ecology.js";

test("canopy shade is accumulated into nearby habitat cells", () => {
  const env = createHabitat(1200, 800, 31);
  const field = 7 * env.cols + 14;
  const x = (14.5) * env.width / env.cols;
  const y = (7.5) * env.height / env.rows;
  const plants = [{ x, y, energy: 1, traits: { canopyHeight: 1.8 }, nodes: Array.from({ length: 18 }, (_, id) => ({ id })) }];
  advanceFieldEcology(env, plants, [], 1);
  assert.ok(plants[0].localShade > 0);
  assert.ok(env.fields[field].canopyShade > 0);
});

test("carcass mass loss returns detritus and humus to its soil cell", () => {
  const env = createHabitat(1200, 800, 33);
  const x = 600, y = 400;
  const chunk = { x, y, initialMass: 1, mass: .5 };
  const result = advanceFieldEcology(env, [], [chunk], 1);
  const index = Math.floor(y / env.height * env.rows) * env.cols + Math.floor(x / env.width * env.cols);
  assert.ok(result.detritus > .3);
  assert.ok(env.fields[index].detritus > .3);
  assert.ok(env.fields[index].humus > 0);
  assert.ok(env.fields[index].detritusBoost > 0);
});

test("cloud moisture creates local rainfall and wind", () => {
  const env = createHabitat(1200, 800, 32);
  env.clock = 18000;
  for (const field of env.fields) field.moisture = .2;
  env.clouds = [{ id: 1, x: 500, y: 400, vx: 0, vy: 0, moisture: 1 }];
  const before = env.fields.reduce((sum, field) => sum + field.moisture, 0);
  const result = advanceFieldEcology(env, [], [], 240);
  const after = env.fields.reduce((sum, field) => sum + field.moisture, 0);
  assert.ok(result.rainfall > 0);
  assert.ok(after > before);
  assert.ok(env.fields.some(field => Math.abs(field.windX) + Math.abs(field.windY) > 0));
});
