import test from "node:test";
import assert from "node:assert/strict";
import { TRAIT_DEFAULTS, TRAIT_KEYS, TRAIT_LIMITS } from "../organisms/genetics.js";
import {
  GENE_REGISTRY_VERSION, GENE_DEFINITIONS, GENE_IDS, GENE_CATEGORIES,
  getGeneDefinition, normalizeGeneValue, createGeneState, validateGeneRecord
} from "../organisms/gene-registry.js";

test("gene registry has stable unique identifiers and valid metadata", () => {
  assert.equal(GENE_REGISTRY_VERSION, 1);
  assert.equal(new Set(GENE_IDS).size, GENE_IDS.length);
  assert.ok(GENE_IDS.length >= 150, `expected broad catalogue, got ${GENE_IDS.length}`);
  for (const gene of GENE_DEFINITIONS) {
    assert.ok(gene.id && /^[a-z][a-z0-9_]*$/.test(gene.id), gene.id);
    assert.ok(GENE_CATEGORIES.includes(gene.category), gene.category);
    assert.ok(Number.isFinite(gene.min) && Number.isFinite(gene.max) && gene.min < gene.max, gene.id);
    assert.ok(gene.defaultValue >= gene.min && gene.defaultValue <= gene.max, gene.id);
    assert.ok(["direct", "indirect", "conditional", "modifier"].includes(gene.visibility), gene.id);
    assert.ok(["active", "latent"].includes(gene.status), gene.id);
  }
});

test("every legacy trait remains mapped with its original range and default", () => {
  const legacy = GENE_DEFINITIONS.filter(gene => gene.legacyTrait);
  assert.equal(legacy.length, TRAIT_KEYS.length);
  for (const key of TRAIT_KEYS) {
    const id = key.replace(/[A-Z]/g, letter => "_" + letter.toLowerCase());
    const gene = getGeneDefinition(id);
    assert.equal(gene.legacyTrait, key);
    assert.deepEqual([gene.min, gene.max], TRAIT_LIMITS[key]);
    assert.equal(gene.defaultValue, TRAIT_DEFAULTS[key]);
    assert.ok(gene.status === "active");
  }
});

test("registry extension does not reorder legacy regulator targets", () => {
  assert.deepEqual(TRAIT_KEYS, [
    "speed","perception","metabolism","fertility","hue","size","mass","segmentGrowth",
    "aggression","attack","damage","defense","attackSpeed","tracking","carnivory",
    "sexDrive","maturity","gestation","clutchSize","parentalCare","courtship","seasonality",
    "flee","visionRange","visionArc","maneuverability","attackCost","fusionAffinity",
    "coordination","fusionArchitecture","parasitism","grooming","tolerance","symbiosis",
    "legLength","antennaLength","bodyFlexibility"
  ]);
});

test("gene value normalisation and state construction clamp safely", () => {
  assert.equal(normalizeGeneValue("body_width", 9), 2);
  assert.equal(normalizeGeneValue("body_width", -4), 0);
  assert.equal(createGeneState({ speed: 1.7 }).speed, 1.7);
  assert.equal(createGeneState({ body_width: 8 }).body_width, 2);
});

test("gene records reject unknown, non-finite and out-of-range values", () => {
  assert.equal(validateGeneRecord({ id: "body_width", value: 1.5 }).valid, true);
  assert.equal(validateGeneRecord({ id: "not_a_gene", value: 1 }).reason, "unknown-gene");
  assert.equal(validateGeneRecord({ id: "body_width", value: Infinity }).reason, "non-finite-value");
  assert.equal(validateGeneRecord({ id: "body_width", value: 3 }).reason, "out-of-range");
  assert.equal(validateGeneRecord(null).reason, "record-required");
});

test("reroll and synergy genes expose the specified modifier ranges", () => {
  assert.deepEqual([getGeneDefinition("reroll_global").min, getGeneDefinition("reroll_global").max], [0.8, 1.25]);
  assert.deepEqual([getGeneDefinition("reroll_attack_defence").min, getGeneDefinition("reroll_attack_defence").max], [0.5, 2]);
  assert.equal(getGeneDefinition("synergy_apex_pursuit_predator").status, "latent");
  assert.equal(getGeneDefinition("synergy_apex_pursuit_predator").category, "synergy");
});
