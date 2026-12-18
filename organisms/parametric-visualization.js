/**
 * Parametric morphology and pose system for Boids organisms.
 *
 * This is the first executable implementation of the previously discussed
 * parametric visualisation architecture. It is deliberately renderer-neutral:
 * it produces stable geometry/pose descriptors for Canvas, WebGL or sprite
 * renderers, while simulation and combat remain authoritative elsewhere.
 */
export const PARAMETRIC_VISUAL_API = "boids-parametric-visual/1";

export const VISUAL_PARAMETER_FAMILIES = Object.freeze({
  morphology: Object.freeze([
    "bodyLength", "bodyWidth", "segmentSpacing", "segmentTaper", "headScale",
    "tailScale", "bodyCurvature", "bodyFlexibility", "segmentOverlap",
    "shellThickness", "surfaceRelief", "asymmetry"
  ]),
  appendages: Object.freeze([
    "legLength", "legWidth", "legSpread", "legSplay", "legArticulation",
    "antennaLength", "antennaSpread", "mandibleLength", "mandibleWidth",
    "forcipuleCurve", "tailAppendageLength", "appendageDensity"
  ]),
  animation: Object.freeze([
    "gaitFrequency", "gaitAmplitude", "waveSpeed", "waveAmplitude",
    "turnLean", "headBob", "breathingAmplitude", "idleSway",
    "attackWindup", "attackFollowThrough", "recoveryDamping", "poseStiffness"
  ]),
  surface: Object.freeze([
    "hue", "saturation", "luminance", "patternScale", "patternContrast",
    "roughness", "translucency", "bioluminescence", "damageVisibility",
    "armourTint", "venomGlow", "acidBurnIntensity"
  ])
});

export const VISUAL_PARAMETER_COUNT = Object.values(VISUAL_PARAMETER_FAMILIES)
  .reduce((total, family) => total + family.length, 0);

const clamp = (value, min = 0, max = 1) =>
  Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const trait = (organism, key, fallback) =>
  finite(organism?.visualTraits?.[key], finite(organism?.traits?.[key], fallback));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function segmentRadiusProfile(t, taper, headScale, tailScale) {
  const head = 1 + (headScale - 1) * (1 - smoothstep(0, 0.22, t));
  const tail = 1 + (tailScale - 1) * smoothstep(0.58, 1, t);
  const organic = 1 + 0.08 * Math.sin(t * Math.PI * 2);
  return Math.max(0.08, (1 - taper * t) * head * tail * organic);
}

export function createParametricVisual(organism, {
  combat = null,
  tick = 0,
  gaitPhase = organism?.gaitPhase ?? organism?.legPhase ?? 0,
  quality = "full"
} = {}) {
  if (!organism || typeof organism !== "object") {
    throw new TypeError("An organism is required");
  }

  const body = Array.isArray(organism.bodySegments) ? organism.bodySegments : [];
  const count = Math.max(1, Math.min(512,
    body.length || Math.floor(finite(organism.segments, 1))));
  const p = {
    bodyLength: clamp(trait(organism, "bodyLength", 1), 0.2, 4),
    bodyWidth: clamp(trait(organism, "bodyWidth", 1), 0.2, 4),
    segmentSpacing: clamp(trait(organism, "segmentSpacing", 1), 0.25, 3),
    segmentTaper: clamp(trait(organism, "segmentTaper", 0.34), 0, 0.85),
    headScale: clamp(trait(organism, "headScale", 1.18), 0.4, 3),
    tailScale: clamp(trait(organism, "tailScale", 0.68), 0.2, 2),
    bodyCurvature: clamp(trait(organism, "bodyCurvature", 0.5), 0, 2),
    bodyFlexibility: clamp(trait(organism, "bodyFlexibility", 0.7), 0, 2),
    segmentOverlap: clamp(trait(organism, "segmentOverlap", 0.12), 0, 0.6),
    shellThickness: clamp(trait(organism, "shellThickness", 0.5), 0, 2),
    surfaceRelief: clamp(trait(organism, "surfaceRelief", 0.45), 0, 2),
    asymmetry: clamp(trait(organism, "asymmetry", 0), -1, 1),
    legLength: clamp(trait(organism, "legLength", 1), 0, 3),
    legWidth: clamp(trait(organism, "legWidth", 0.22), 0.04, 1),
    legSpread: clamp(trait(organism, "legSpread", 1), 0, 2.5),
    legSplay: clamp(trait(organism, "legSplay", 0.35), 0, 1.5),
    legArticulation: clamp(trait(organism, "legArticulation", 0.8), 0, 2),
    antennaLength: clamp(trait(organism, "antennaLength", 1), 0, 4),
    antennaSpread: clamp(trait(organism, "antennaSpread", 0.7), 0, 2),
    mandibleLength: clamp(trait(organism, "mandibleLength", 0.8), 0, 3),
    mandibleWidth: clamp(trait(organism, "mandibleWidth", 0.25), 0.04, 1.5),
    forcipuleCurve: clamp(trait(organism, "forcipuleCurve", 0.5), 0, 2),
    tailAppendageLength: clamp(trait(organism, "tailAppendageLength", 0.65), 0, 3),
    appendageDensity: clamp(trait(organism, "appendageDensity", 1), 0, 2),
    gaitFrequency: clamp(trait(organism, "gaitFrequency", 1), 0, 4),
    gaitAmplitude: clamp(trait(organism, "gaitAmplitude", 1), 0, 2),
    waveSpeed: clamp(trait(organism, "waveSpeed", 1), 0, 4),
    waveAmplitude: clamp(trait(organism, "waveAmplitude", 0.35), 0, 2),
    turnLean: clamp(trait(organism, "turnLean", 0.4), 0, 2),
    headBob: clamp(trait(organism, "headBob", 0.12), 0, 1),
    breathingAmplitude: clamp(trait(organism, "breathingAmplitude", 0.025), 0, 0.3),
    idleSway: clamp(trait(organism, "idleSway", 0.08), 0, 1),
    attackWindup: clamp(trait(organism, "attackWindup", 1), 0, 3),
    attackFollowThrough: clamp(trait(organism, "attackFollowThrough", 1), 0, 3),
    recoveryDamping: clamp(trait(organism, "recoveryDamping", 0.7), 0, 2),
    poseStiffness: clamp(trait(organism, "poseStiffness", 0.5), 0, 2),
    hue: finite(organism.visual?.hue, 0),
    saturation: clamp(finite(organism.visual?.saturation, 0.7), 0, 1),
    luminance: clamp(finite(organism.visual?.luminance, 0.5), 0, 1),
    patternScale: clamp(trait(organism, "patternScale", 1), 0, 4),
    patternContrast: clamp(trait(organism, "patternContrast", 0.4), 0, 1),
    roughness: clamp(trait(organism, "roughness", 0.6), 0, 1),
    translucency: clamp(trait(organism, "translucency", 0), 0, 1),
    bioluminescence: clamp(trait(organism, "bioluminescence", 0), 0, 1),
    damageVisibility: clamp(trait(organism, "damageVisibility", 1), 0, 2),
    armourTint: clamp(trait(organism, "armourTint", 0.25), 0, 1),
    venomGlow: clamp(trait(organism, "venomGlow", 0.5), 0, 2),
    acidBurnIntensity: clamp(trait(organism, "acidBurnIntensity", 1), 0, 2)
  };

  const pose = combat?.pose ?? {};
  const damage = combat?.surface?.damage ?? clamp(1 - finite(organism.health, 1));
  const integrity = combat?.anatomy?.segmentIntegrity ?? organism.segmentHealth ?? [];
  const phase = finite(gaitPhase) + finite(tick) * p.gaitFrequency * 0.035;
  const segments = new Array(count);

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    const source = body[i] ?? {};
    const localIntegrity = clamp(finite(integrity[i], 1));
    const wave = Math.sin(phase - t * p.waveSpeed * 2.4) * p.waveAmplitude;
    const curl = finite(pose.bodyCurl) * Math.sin(t * Math.PI);
    const tension = finite(pose.bodyTension) * p.poseStiffness;
    const attackBend = finite(pose.headPitch) * (1 - smoothstep(0.05, 0.55, t));
    const radius = Math.max(0.01, finite(source.radius, finite(source.r, organism.radius ?? 1)));
    const profile = segmentRadiusProfile(t, p.segmentTaper, p.headScale, p.tailScale);
    segments[i] = {
      index: i,
      longitudinal: t,
      x: finite(source.x),
      y: finite(source.y),
      angle: finite(source.angle) + wave * p.bodyFlexibility + curl * p.bodyCurvature + attackBend,
      angleOffset: wave * p.bodyFlexibility + curl * p.bodyCurvature + attackBend,
      radiusX: radius * p.bodyWidth * profile * (1 - damage * (1 - localIntegrity) * 0.08),
      radiusY: radius * p.bodyWidth * profile * (1 - p.segmentOverlap),
      length: radius * 2 * p.bodyLength * p.segmentSpacing,
      shell: p.shellThickness * profile,
      relief: p.surfaceRelief * profile,
      flex: clamp(Math.abs(wave) + Math.abs(curl) + tension * 0.15, 0, 2),
      integrity: localIntegrity,
      damage: (1 - localIntegrity) * p.damageVisibility
    };
  }

  const appendageCount = quality === "low" ? Math.min(count, 8) : count;
  const appendages = new Array(appendageCount);
  for (let i = 0; i < appendageCount; i++) {
    const t = appendageCount === 1 ? 0 : i / (appendageCount - 1);
    const swing = Math.sin(phase - t * p.waveSpeed * 2.4) * p.gaitAmplitude;
    const active = finite(pose.appendageFlex);
    appendages[i] = {
      segmentIndex: quality === "low" ? Math.round(t * (count - 1)) : i,
      leftAngle: swing * p.legArticulation + p.legSplay + active * 0.18,
      rightAngle: -swing * p.legArticulation - p.legSplay - active * 0.18,
      length: p.legLength * (1 - p.segmentTaper * t),
      width: p.legWidth,
      spread: p.legSpread,
      flex: active
    };
  }

  return {
    api: PARAMETRIC_VISUAL_API,
    organismId: organism.id == null ? null : String(organism.id),
    quality,
    parameters: p,
    anatomy: {
      segmentCount: count,
      segments,
      appendages,
      head: {
        scale: p.headScale,
        antennaLength: p.antennaLength,
        antennaSpread: p.antennaSpread,
        mandibleLength: p.mandibleLength,
        mandibleWidth: p.mandibleWidth,
        forcipuleCurve: p.forcipuleCurve
      },
      tail: { scale: p.tailScale, appendageLength: p.tailAppendageLength }
    },
    animation: {
      gaitPhase: phase,
      gaitAmplitude: p.gaitAmplitude,
      waveSpeed: p.waveSpeed,
      headBob: p.headBob,
      idleSway: p.idleSway,
      breathing: Math.sin(phase * 0.45) * p.breathingAmplitude,
      attackPhase: pose.attackPhase ?? "idle",
      attackWeight: clamp(pose.attackWeight),
      bodyCurl: clamp(pose.bodyCurl),
      bodyTension: clamp(pose.bodyTension),
      airborne: clamp(pose.airborne),
      mountWeight: clamp(pose.mountWeight),
      gripWeight: clamp(pose.gripWeight),
      shieldWeight: clamp(pose.shieldWeight),
      parryWeight: clamp(pose.parryWeight),
      feintWeight: clamp(pose.feintWeight),
      dashWeight: clamp(pose.dashWeight),
      rollWeight: clamp(pose.rollWeight),
      burrowWeight: clamp(pose.burrowWeight),
      rearingWeight: clamp(pose.rearingWeight)
    },
    surface: {
      ...p,
      damage: clamp(damage * p.damageVisibility),
      armourStress: clamp(combat?.surface?.armourStress),
      venom: clamp(combat?.surface?.venom * p.venomGlow),
      acidBurn: clamp(combat?.surface?.acidBurn * p.acidBurnIntensity)
    }
  };
}
