import test from "node:test";
import assert from "node:assert/strict";
import { centipedeAppearancePalette, drawCentipedeSurface } from "../organisms/appearance.js";

function context() {
  const calls = [];
  const gradient = { addColorStop: (...args) => calls.push(["stop", ...args]) };
  const ctx = {
    calls, save(){calls.push(["save"]);}, restore(){calls.push(["restore"]);},
    beginPath(){calls.push(["beginPath"]);}, clip(){calls.push(["clip"]);}, moveTo(...a){calls.push(["moveTo",...a]);}, lineTo(...a){calls.push(["lineTo",...a]);}, ellipse(...a){calls.push(["ellipse",...a]);},
    fillRect(...a){calls.push(["fillRect",...a]);}, stroke(){calls.push(["stroke"]);},
    fill(){calls.push(["fill"]);}, arc(...a){calls.push(["arc",...a]);},
    createLinearGradient(...a){calls.push(["gradient",...a]);return gradient;}
  };
  return ctx;
}

test("appearance palette responds to inherited pigment and seasonal shift genes", () => {
  const base = centipedeAppearancePalette(195, {});
  const evolved = centipedeAppearancePalette(195, { saturation: .95, lightness: .72, seasonalShift: 1 });
  assert.notEqual(base.base, evolved.base);
  assert.notEqual(base.light, evolved.light);
  assert.match(evolved.base, /%/);
});

test("surface renderer draws deterministic stripes, spots, countershading and glow", () => {
  const a = context(), b = context();
  const appearance = {
    saturation: .9, lightness: .7, contrast: .9, complexity: .8,
    stripeDensity: .8, spotDensity: .7, countershading: .8,
    iridescence: .9, bioluminescence: .8, fluorescence: .7,
    warningColour: .8, camouflage: .4
  };
  drawCentipedeSurface(a, { radius: 4, hue: 120, appearance, index: 3, tick: 100 });
  drawCentipedeSurface(b, { radius: 4, hue: 120, appearance, index: 3, tick: 100 });
  assert.deepEqual(a.calls, b.calls);
  assert.ok(a.calls.some(call => call[0] === "stroke"));
  assert.ok(a.calls.some(call => call[0] === "fill"));
  assert.ok(a.calls.some(call => call[0] === "gradient"));
  assert.deepEqual(a.calls[0], ["save"]);
  assert.deepEqual(a.calls.at(-1), ["restore"]);
});

test("surface renderer safely ignores invalid radii and missing contexts", () => {
  assert.doesNotThrow(() => drawCentipedeSurface(null, { radius: 4 }));
  const ctx = context();
  drawCentipedeSurface(ctx, { radius: 0 });
  assert.equal(ctx.calls.length, 0);
});
