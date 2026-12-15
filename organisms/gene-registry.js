// Stable gene catalogue for the expanded centipede genetics system.
// Pass 1 defines identities and metadata only. It deliberately does not alter
// TRAIT_KEYS or chromosome regulator indices; phenotype integration follows later.
import { TRAIT_DEFAULTS, TRAIT_LIMITS, TRAIT_KEYS } from "./genetics.js";

export const GENE_REGISTRY_VERSION = 7;

const GROUPS = Object.freeze({
  morphology: `body_length body_width body_height segment_count segment_size segment_growth segment_uniformity segment_spacing segment_shape segment_specialisation front_body_proportion rear_body_proportion head_size head_shape neck_flexibility tail_length tail_shape tail_flexibility body_flexibility joint_flexibility body_streamlining exoskeleton_thickness armour_coverage segment_redundancy regional_growth segment_differentiation morphological_integration symmetry developmental_stability`,
  locomotion: `leg_count leg_length leg_thickness leg_curvature leg_spacing leg_orientation leg_segmentation leg_specialisation limb_coordination leg_power grip_strength climbing_adaptation swimming_adaptation burrowing_adaptation gait_frequency speed acceleration deceleration agility manoeuvrability stability grappling`,
  sensory: `antenna_length antenna_thickness antenna_segmentation antenna_curvature antenna_sensitivity eye_count eye_size eye_arrangement vision_range vision_arc vision_precision ocelli_development vibration_sensitivity chemical_sensitivity magnetic_sensitivity sensory_range sensory_precision spatial_memory route_memory pattern_recognition attention_control threat_recognition target_selection`,
  mouth_combat: `jaw_size jaw_shape jaw_strength bite_speed bite_accuracy bite_persistence forcipule_size forcipule_curvature venom_potency venom_production toxin_resistance attack attack_speed damage defence aggression attack_persistence combat_experience pain_tolerance escape_response attack_anticipation`,
  appearance: `hue saturation brightness segment_pigmentation colour_gradient striping spotting pattern_density pattern_symmetry pattern_complexity countershading camouflage warning_colour iridescence bioluminescence fluorescence pigment_distribution colour_change_response surface_roughness plate_texture spine_length spine_density spine_curvature spine_orientation bristle_density bristle_length mineralisation defensive_secretion carapace_development pleural_development ventral_plating frond_development paddle_development sensory_bristles adhesive_structures respiratory_structures tail_appendages defensive_appendages mineral_lattice decorative_structures`,
  physiology: `mass fat_storage muscle_development metabolism oxygen_efficiency nutrient_absorption water_retention energy_conversion heat_regulation stress_resistance immune_efficiency detoxification cellular_maintenance regeneration healing_rate regeneration_capacity ageing_resistance senescence growth_efficiency maturation_rate growth_rate developmental_flexibility thermal_tolerance moisture_tolerance`,
  reproduction: `fertility sex_drive maturity gestation clutch_size parental_care courtship seasonality mate_selectivity mate_recognition genetic_compatibility fertilisation_efficiency egg_size egg_pigmentation eggshell_thickness egg_protection incubation_behaviour brood_synchronisation juvenile_growth juvenile_independence infant_attachment brood_cohesion reproductive_longevity reproductive_season_timing sexual_dimorphism offspring_recognition nest_construction nest_defence genetic_diversity_preference`,
  behaviour: `tracking flee curiosity exploration territoriality social_tolerance group_cohesion cooperation food_hoarding nest_fidelity grooming risk_aversion hunting_persistence ambush threat_display dominance_recognition defensive_coordination social_learning territorial_memory behavioural_persistence habituation learning_rate memory decision_consistency behavioural_flexibility`,
  ecology: `temperature_tolerance thermal_preference salinity_tolerance flood_tolerance uv_resistance seasonal_dormancy nocturnal_adaptation habitat_preference habitat_switching microhabitat_selection soil_penetration substrate_adhesion dietary_flexibility digestive_efficiency digestive_specialisation carnivory herbivory frugivory toxin_resistance environmental_responsiveness phenotypic_plasticity acclimatisation_rate epigenetic_memory reversible_seasonal_adaptation`,
  regulation: `expression_strength expression_suppression activation_threshold developmental_timing environmental_sensitivity expression_stability developmental_canalisation mutation_rate mutation_hotspot_sensitivity recombination_rate`,
  interaction: `reroll_global reroll_body_proportions reroll_attack_defence reroll_speed_grappling reroll_agility_stability reroll_burst_endurance reroll_healing_regeneration reroll_sensory_strategy reroll_jaw_specialisation reroll_fertility_parental_investment reroll_armour_flexibility reroll_feeding_strategy reroll_neural_strategy reroll_growth_efficiency`,
  synergy: `synergy_global synergy_pursuit_predator synergy_grappling_hunter synergy_armoured_tank synergy_endurance_survivor synergy_ambush_specialist synergy_agile_climber synergy_pursuit_interceptor synergy_siege_predator synergy_fortress_defender synergy_efficient_forager synergy_brood_guardian synergy_apex_pursuit_predator synergy_living_fortress synergy_capture_specialist synergy_endurance_nomad synergy_cooperative_brood synergy_living_battering_ram synergy_precision_assassin synergy_regenerative_survivor synergy_aquatic_specialist synergy_tunnel_hunter synergy_silent_stalker synergy_maternal_fortress synergy_adaptive_generalist synergy_efficient_giant synergy_coordinated_predator`
});

const LEGACY_META = Object.freeze({
  speed: ["locomotion", "indirect"], perception: ["sensory", "indirect"],
  metabolism: ["physiology", "conditional"], fertility: ["reproduction", "indirect"],
  hue: ["appearance", "direct"], size: ["morphology", "direct"],
  mass: ["physiology", "direct"], segmentGrowth: ["morphology", "direct"],
  aggression: ["behaviour", "indirect"], attack: ["mouth_combat", "indirect"],
  damage: ["mouth_combat", "indirect"], defense: ["mouth_combat", "indirect"],
  attackSpeed: ["mouth_combat", "indirect"], tracking: ["behaviour", "indirect"],
  carnivory: ["ecology", "indirect"], sexDrive: ["reproduction", "indirect"],
  maturity: ["reproduction", "indirect"], gestation: ["reproduction", "indirect"],
  clutchSize: ["reproduction", "direct"], parentalCare: ["reproduction", "indirect"],
  courtship: ["reproduction", "indirect"], seasonality: ["ecology", "conditional"],
  flee: ["behaviour", "indirect"], visionRange: ["sensory", "indirect"],
  visionArc: ["sensory", "indirect"], maneuverability: ["locomotion", "indirect"],
  attackCost: ["physiology", "conditional"], fusionAffinity: ["interaction", "conditional"],
  coordination: ["locomotion", "indirect"], fusionArchitecture: ["morphology", "direct"],
  parasitism: ["interaction", "direct"], grooming: ["behaviour", "indirect"],
  tolerance: ["behaviour", "indirect"], symbiosis: ["ecology", "conditional"],
  legLength: ["locomotion", "direct"], antennaLength: ["sensory", "direct"],
  bodyFlexibility: ["morphology", "direct"],
  bodyLength: ["morphology", "direct"], bodyWidth: ["morphology", "direct"],
  bodyHeight: ["morphology", "direct"], segmentCount: ["morphology", "direct"],
  segmentSize: ["morphology", "direct"], segmentUniformity: ["morphology", "direct"],
  segmentSpacing: ["morphology", "direct"], headSize: ["morphology", "direct"],
  tailLength: ["morphology", "direct"], exoskeletonThickness: ["appearance", "direct"],
  armourCoverage: ["appearance", "direct"], growthEfficiency: ["physiology", "conditional"],
  maturationRate: ["physiology", "conditional"], developmentalFlexibility: ["regulation", "modifier"],
  regionalGrowth: ["morphology", "direct"],
  legCount: ["locomotion", "direct"], legThickness: ["locomotion", "direct"],
  legCurvature: ["locomotion", "direct"], legSpacing: ["locomotion", "direct"],
  antennaThickness: ["sensory", "direct"], eyeCount: ["sensory", "direct"], eyeSize: ["sensory", "direct"],
  pigmentSaturation: ["appearance", "direct"], pigmentLightness: ["appearance", "direct"],
  pigmentContrast: ["appearance", "direct"], patternComplexity: ["appearance", "direct"],
  stripeDensity: ["appearance", "direct"], spotDensity: ["appearance", "direct"],
  countershading: ["appearance", "direct"], iridescence: ["appearance", "direct"],
  bioluminescence: ["appearance", "direct"], fluorescence: ["appearance", "direct"],
  warningColour: ["appearance", "direct"], camouflage: ["appearance", "direct"],
  seasonalColourShift: ["appearance", "conditional"], maximumLength: ["morphology", "direct"],
  metabolicEfficiency: ["physiology", "direct"], maintenanceEfficiency: ["physiology", "direct"],
  locomotorEfficiency: ["physiology", "direct"], repairEfficiency: ["physiology", "direct"],
  regenerationRate: ["physiology", "direct"], regenerationCapacity: ["physiology", "direct"],
  energyReserve: ["physiology", "direct"], reproductiveInvestment: ["reproduction", "direct"], mateSelectivity: ["reproduction", "conditional"], geneticCompatibility: ["reproduction", "conditional"], fertilisationEfficiency: ["reproduction", "conditional"], eggSize: ["reproduction", "direct"], eggshellThickness: ["reproduction", "direct"], eggProtection: ["reproduction", "direct"], broodSynchrony: ["reproduction", "conditional"], juvenileGrowth: ["reproduction", "conditional"], juvenileIndependence: ["reproduction", "conditional"], infantAttachment: ["reproduction", "conditional"], broodCohesion: ["reproduction", "conditional"], reproductiveLongevity: ["reproduction", "conditional"], sexualDimorphism: ["morphology", "direct"], nestConstruction: ["reproduction", "direct"], nestDefence: ["reproduction", "direct"], offspringRecognition: ["reproduction", "conditional"], geneticDiversityPreference: ["reproduction", "conditional"]
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const titleCase = id => id.split("_").map(part => part[0].toUpperCase() + part.slice(1)).join(" ");

const definitions = [];
for (const key of TRAIT_KEYS) {
  const [category, visibility] = LEGACY_META[key] || ["physiology", "conditional"];
  const [min, max] = TRAIT_LIMITS[key] || [0, 2];
  definitions.push({
    id: key.replace(/[A-Z]/g, letter => "_" + letter.toLowerCase()),
    name: titleCase(key.replace(/[A-Z]/g, letter => "_" + letter.toLowerCase())),
    category, min, max, defaultValue: TRAIT_DEFAULTS[key],
    visibility, status: "active", legacyTrait: key,
    chromosome: "named-trait"
  });
}

const LEGACY_IDS = new Set(definitions.map(gene => gene.id));
for (const [category, ids] of Object.entries(GROUPS)) {
  for (const id of ids.split(/\s+/).filter(Boolean)) {
    if (LEGACY_IDS.has(id)) continue;
    // Gene metadata is intentionally conservative until its dedicated mechanic
    // is connected. 0..2 is a neutral normalised capacity range, not a promise
    // that every trait is already active in the simulation.
    const binary = /^(camouflage|bioluminescence|fluorescence|warning_colour|countershading|striping|spotting|iridescence|colour_change_response|seasonal_dormancy|nocturnal_adaptation|magnetic_sensitivity|cooperation|food_hoarding|nest_fidelity|social_learning|phenotypic_plasticity|epigenetic_memory|reversible_seasonal_adaptation)$/.test(id);
    const [min, max, defaultValue] = id === "reroll_global" ? [0.8, 1.25, 1] : id.startsWith("reroll_") ? [0.5, 2, 1] : binary ? [0, 1, 0.5] : [0, 2, 1];
    const visibility = category === "appearance" || category === "morphology" || category === "locomotion"
      ? "direct"
      : category === "regulation" || category === "interaction" || category === "synergy"
        ? "modifier"
        : category === "ecology" || category === "physiology"
          ? "conditional" : "indirect";
    definitions.push({
      id, name: titleCase(id), category, min, max, defaultValue,
      visibility, status: "latent", legacyTrait: null,
      chromosome: "named-trait"
    });
    LEGACY_IDS.add(id);
  }
}

export const GENE_DEFINITIONS = Object.freeze(definitions.map(gene => Object.freeze(gene)));
export const GENE_IDS = Object.freeze(GENE_DEFINITIONS.map(gene => gene.id));
export const GENE_CATEGORIES = Object.freeze(Object.keys(GROUPS));

const BY_ID = new Map(GENE_DEFINITIONS.map(gene => [gene.id, gene]));

export function getGeneDefinition(id) {
  return BY_ID.get(String(id)) || null;
}

export function normalizeGeneValue(id, value) {
  const gene = getGeneDefinition(id);
  if (!gene) throw new RangeError(`Unknown gene: ${id}`);
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new TypeError(`Gene value must be finite: ${id}`);
  return clamp(numeric, gene.min, gene.max);
}

export function createGeneState(values = {}) {
  const state = Object.create(null);
  for (const gene of GENE_DEFINITIONS) {
    const supplied = Object.hasOwn(values, gene.id)
      ? values[gene.id]
      : gene.legacyTrait && Object.hasOwn(values, gene.legacyTrait)
        ? values[gene.legacyTrait] : gene.defaultValue;
    state[gene.id] = normalizeGeneValue(gene.id, supplied);
  }
  return state;
}

export function validateGeneRecord(record) {
  if (!record || typeof record !== "object") return { valid: false, reason: "record-required" };
  const gene = getGeneDefinition(record.id);
  if (!gene) return { valid: false, reason: "unknown-gene" };
  const value = Number(record.value);
  if (!Number.isFinite(value)) return { valid: false, reason: "non-finite-value" };
  if (value < gene.min || value > gene.max) return { valid: false, reason: "out-of-range" };
  return { valid: true, gene, value };
}
