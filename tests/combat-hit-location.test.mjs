import test from "node:test";
import assert from "node:assert/strict";
import { locateBodyImpact, tailSeverCount } from "../combat/hit-location.js";

const body = Array.from({ length: 10 }, (_, i) => ({ x: 100 - i * 8, y: 20 }));

test("impact mapping distinguishes head, trunk and tail by nearest articulated point", () => {
  const agent = { bodySegments: body };
  assert.equal(locateBodyImpact(agent, 100, 20).region, "head");
  assert.equal(locateBodyImpact(agent, 76, 20).region, "trunk");
  const tail = locateBodyImpact(agent, 28, 20);
  assert.equal(tail.segmentIndex, 9);
  assert.equal(tail.region, "tail");
});

test("tail severing requires a qualifying hit in the posterior 30 percent", () => {
  assert.equal(tailSeverCount({ segmentCount: 10, segmentIndex: 5, damage: .8 }), 0);
  assert.equal(tailSeverCount({ segmentCount: 10, segmentIndex: 9, damage: .09 }), 0);
  assert.equal(tailSeverCount({ segmentCount: 10, segmentIndex: 9, damage: .3 }), 3);
});

test("head and single-segment organisms are protected", () => {
  assert.equal(tailSeverCount({ segmentCount: 10, segmentIndex: 0, damage: 1 }), 0);
  assert.equal(tailSeverCount({ segmentCount: 1, segmentIndex: 0, damage: 1 }), 0);
});

test("missing geometry cannot invent a tail hit", () => {
  assert.equal(locateBodyImpact({ bodySegments: [] }, 0, 0).segmentIndex, null);
  assert.equal(tailSeverCount({ segmentCount: 8, segmentIndex: null, damage: 1 }), 0);
});
