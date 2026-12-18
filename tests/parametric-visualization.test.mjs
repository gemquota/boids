import test from "node:test";
import assert from "node:assert/strict";
import { createParametricVisual, PARAMETRIC_VISUAL_API, VISUAL_PARAMETER_COUNT } from "../organisms/parametric-visualization.js";
import { toCombatVisualFrame } from "../organisms/combat-visual-state.js";

test("parametric visual schema exposes morphology, appendage, animation and surface families", () => {
  assert.equal(VISUAL_PARAMETER_COUNT, 48);
});

test("parametric visual descriptor builds bounded segment geometry from organism morphology", () => {
  const organism = {
    id: "centi-a", radius: 3, segments: 4, health: 0.8,
    traits: { bodyWidth: 1.4, legLength: 1.2, segmentTaper: 0.5 },
    bodySegments: [{ x: 0, y: 0, r: 3 }, { x: -2, y: 0, r: 2.8 }, { x: -4, y: 0, r: 2.5 }, { x: -6, y: 0, r: 2.2 }],
    segmentHealth: [1, 1, 0.5, 1]
  };
  const visual = createParametricVisual(organism, { tick: 10 });
  assert.equal(visual.api, PARAMETRIC_VISUAL_API);
  assert.equal(visual.anatomy.segmentCount, 4);
  assert.ok(visual.anatomy.segments[0].radiusX > visual.anatomy.segments[3].radiusX, JSON.stringify(visual.anatomy.segments.map(s => ({ radiusX: s.radiusX, integrity: s.integrity, damage: s.damage }))));
  assert.equal(visual.anatomy.appendages.length, 4);
  assert.ok(visual.anatomy.segments.every(s => Number.isFinite(s.radiusX) && s.radiusX > 0));
});

test("combat pose channels deform the parametric body and preserve segment damage", () => {
  const organism = { id: 2, health: 0.6, radius: 2, bodySegments: [{ r: 2 }, { r: 2 }, { r: 2 }], segmentHealth: [1, 0.5, 1] };
  const combat = toCombatVisualFrame(organism, {
    tick: 8,
    combatState: { action: { move: "hook", startTick: 5, startup: 1, active: 5, recovery: 4 } }
  });
  const visual = createParametricVisual(organism, { combat, tick: 8 });
  assert.equal(visual.animation.attackPhase, "active");
  assert.ok(visual.anatomy.segments[1].damage > 0, JSON.stringify({ integrity: visual.anatomy.segments.map(s => s.integrity), damage: visual.anatomy.segments.map(s => s.damage), combatIntegrity: combat.anatomy.segmentIntegrity }));
  assert.ok(visual.anatomy.segments[0].angle !== visual.anatomy.segments[2].angle);
});

test("low quality reduces appendage work without changing authoritative body segments", () => {
  const organism = { id: 3, radius: 2, segments: 40, bodySegments: Array.from({ length: 40 }, (_, i) => ({ x: i, y: 0, r: 2 })) };
  const full = createParametricVisual(organism);
  const low = createParametricVisual(organism, { quality: "low" });
  assert.equal(full.anatomy.segments.length, 40);
  assert.equal(low.anatomy.segments.length, 40);
  assert.ok(low.anatomy.appendages.length < full.anatomy.appendages.length);
});
