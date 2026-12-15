import test from "node:test";
import assert from "node:assert/strict";
import { TRAIT_DEFAULTS, TRAIT_KEYS, TRAIT_LIMITS, phenotype } from "../organisms/genetics.js";
import {
  GENE_REGISTRY_VERSION, GENE_DEFINITIONS, GENE_IDS, GENE_CATEGORIES,
  getGeneDefinition, normalizeGeneValue, createGeneState, validateGeneRecord
} from "../organisms/gene-registry.js";

test("gene registry has stable unique identifiers and valid metadata", () => {
  assert.equal(GENE_REGISTRY_VERSION, 7);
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

test("registry extension preserves all legacy regulator target indices", () => {
  const legacy = [
    "speed","perception","metabolism","fertility","hue","size","mass","segmentGrowth",
    "aggression","attack","damage","defense","attackSpeed","tracking","carnivory",
    "sexDrive","maturity","gestation","clutchSize","parentalCare","courtship","seasonality",
    "flee","visionRange","visionArc","maneuverability","attackCost","fusionAffinity",
    "coordination","fusionArchitecture","parasitism","grooming","tolerance","symbiosis",
    "legLength","antennaLength","bodyFlexibility"
  ];
  assert.deepEqual(TRAIT_KEYS.slice(0, legacy.length), legacy);
  assert.deepEqual(TRAIT_KEYS.slice(legacy.length), [
    "bodyLength","bodyWidth","bodyHeight","segmentCount","segmentSize","segmentUniformity",
    "segmentSpacing","headSize","tailLength","exoskeletonThickness","armourCoverage",
    "growthEfficiency","maturationRate","developmentalFlexibility","regionalGrowth","legCount","legThickness","legCurvature","legSpacing","antennaThickness","eyeCount","eyeSize","pigmentSaturation","pigmentLightness","pigmentContrast","patternComplexity","stripeDensity","spotDensity","countershading","iridescence","bioluminescence","fluorescence","warningColour","camouflage","seasonalColourShift","maximumLength","metabolicEfficiency","maintenanceEfficiency","locomotorEfficiency","repairEfficiency","regenerationRate","regenerationCapacity","energyReserve","reproductiveInvestment","mateSelectivity","geneticCompatibility","fertilisationEfficiency","eggSize","eggshellThickness","eggProtection","broodSynchrony","juvenileGrowth","juvenileIndependence","infantAttachment","broodCohesion","reproductiveLongevity","sexualDimorphism","nestConstruction","nestDefence","offspringRecognition","geneticDiversityPreference"
  ]);
});

test("morphology and growth genes are active, heritable phenotype inputs", () => {
  const ids = [
    "body_length","body_width","body_height","segment_count","segment_size",
    "segment_uniformity","segment_spacing","head_size","tail_length",
    "exoskeleton_thickness","armour_coverage","growth_efficiency",
    "maturation_rate","developmental_flexibility","regional_growth","leg_count","leg_thickness","leg_curvature","leg_spacing","antenna_thickness","eye_count","eye_size","pigment_saturation","pigment_lightness","pigment_contrast","pattern_complexity","stripe_density","spot_density","countershading","iridescence","bioluminescence","fluorescence","warning_colour","camouflage","seasonal_colour_shift"
  ];
  for (const id of ids) assert.equal(getGeneDefinition(id).status, "active", id);
  const base = phenotype({});
  const altered = phenotype({
    bodyLength: 1.8, bodyWidth: 1.7, bodyHeight: 1.5, segmentSize: 1.6,
    headSize: 1.8, tailLength: 1.7, exoskeletonThickness: 1.6,
    armourCoverage: .9, segmentSpacing: 1.5, legCount: 2, legThickness: 1.8, legCurvature: 1.7, legSpacing: 1.6, antennaThickness: 1.8, eyeCount: 3, eyeSize: 1.8, pigmentSaturation: .95, pigmentLightness: .7, pigmentContrast: .9, patternComplexity: .9, stripeDensity: .8, spotDensity: .7, countershading: .8, iridescence: .9, bioluminescence: .8, fluorescence: .7, warningColour: .9, camouflage: .6, seasonalColourShift: .8
  });
  assert.ok(altered.length > base.length);
  assert.ok(altered.width > base.width);
  assert.ok(altered.height > base.height);
  assert.ok(altered.radius > base.radius);
  assert.ok(altered.headScale > base.headScale);
  assert.ok(altered.tail > base.tail);
  assert.ok(altered.exoskeletonThickness > base.exoskeletonThickness);
  assert.ok(altered.armourCoverage > base.armourCoverage);
  assert.ok(altered.segmentSpacingScale > base.segmentSpacingScale);
  assert.equal(altered.legCount, 2);
  assert.ok(altered.legThickness > base.legThickness);
  assert.ok(altered.legCurvature > base.legCurvature);
  assert.ok(altered.legSpacing > base.legSpacing);
  assert.ok(altered.antennaThickness > base.antennaThickness);
  assert.ok(altered.eyeCount > base.eyeCount);
  assert.ok(altered.eyeSize > base.eyeSize);
  assert.ok(altered.appearance.saturation > base.appearance.saturation);
  assert.ok(altered.appearance.lightness > base.appearance.lightness);
  assert.ok(altered.appearance.stripeDensity > base.appearance.stripeDensity);
  assert.ok(altered.appearance.spotDensity > base.appearance.spotDensity);
  assert.ok(altered.appearance.iridescence > base.appearance.iridescence);
  assert.ok(altered.appearance.bioluminescence > base.appearance.bioluminescence);
});

test("gene value normalisation and state construction clamp safely", () => {
  assert.equal(normalizeGeneValue("body_width", 9), 2);
  assert.equal(normalizeGeneValue("body_width", -4), 0.5);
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


test("Pass 10 reproductive genes are active, inherited traits with phenotype metadata", () => {
  const genes = ["mate_selectivity","genetic_compatibility","fertilisation_efficiency","egg_size","eggshell_thickness","egg_protection","brood_synchrony","juvenile_growth","juvenile_independence","infant_attachment","brood_cohesion","reproductive_longevity","sexual_dimorphism","nest_construction","nest_defence","offspring_recognition","genetic_diversity_preference"];
  for (const id of genes) assert.equal(getGeneDefinition(id).status, "active", id);
  const p = phenotype({ eggSize: 1.8, juvenileGrowth: 1.7, reproductiveLongevity: 1.9, nestDefence: 1.8 });
  assert.equal(p.physiology.eggSize, 1.8);
  assert.equal(p.physiology.juvenileGrowth, 1.7);
  assert.equal(p.physiology.reproductiveLongevity, 1.9);
  assert.equal(p.physiology.nestDefence, 1.8);
});
