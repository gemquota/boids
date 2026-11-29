import test from "node:test";
import assert from "node:assert/strict";
import { createKinshipIndex, inbreedingCoefficient, summarizeKinship } from "../organisms/kinship.js";

const pedigree = [
  { id: 1, parents: [] },
  { id: 2, parents: [] },
  { id: 3, parents: [1, 2] },
  { id: 4, parents: [1, 2] },
  { id: 5, parents: [3, 6] },
  { id: 6, parents: [] },
  { id: 7, parents: [4, 8] },
  { id: 8, parents: [] },
  { id: 9, parents: [5, 7] }
];

test("founders are unrelated while self-kinship is one half", () => {
  const index = createKinshipIndex(pedigree);
  assert.equal(index.coefficient(1, 2), 0);
  assert.equal(index.coefficient(1, 1), 0.5);
});

test("parent-offspring and full-sibling kinship are one quarter", () => {
  const index = createKinshipIndex(pedigree);
  assert.equal(index.coefficient(1, 3), 0.25);
  assert.equal(index.coefficient(3, 4), 0.25);
  assert.equal(index.coefficient(4, 3), 0.25);
});

test("half-sibling kinship is one eighth", () => {
  const records = [
    { id: 1, parents: [] }, { id: 2, parents: [] },
    { id: 3, parents: [] }, { id: 4, parents: [1, 2] },
    { id: 5, parents: [1, 3] }
  ];
  const index = createKinshipIndex(records);
  assert.equal(index.coefficient(4, 5), 0.125);
});

test("first cousins have kinship one sixteenth", () => {
  const index = createKinshipIndex(pedigree);
  assert.equal(index.coefficient(5, 7), 0.0625);
});

test("offspring inbreeding equals the parents' kinship coefficient", () => {
  const index = createKinshipIndex(pedigree);
  assert.equal(inbreedingCoefficient(5, 7, index), 0.0625);
  assert.equal(index.coefficient(9, 9), 0.53125);
});

test("missing ancestors are treated as unrelated founders and cycles terminate", () => {
  const index = createKinshipIndex([
    { id: 1, parents: [99, 2] },
    { id: 2, parents: [1] },
    { id: 3, parents: [100, 101] }
  ]);
  assert.ok(Number.isFinite(index.coefficient(1, 2)));
  assert.ok(index.coefficient(1, 3) >= 0);
});

test("kinship summary reports pairwise population structure", () => {
  const index = createKinshipIndex(pedigree);
  const summary = summarizeKinship(pedigree.slice(0, 4), index);
  assert.equal(summary.individuals, 4);
  assert.equal(summary.pairs, 6);
  assert.equal(summary.relatedPairs, 5);
  assert.ok(summary.maxKinship <= 0.5);
});
