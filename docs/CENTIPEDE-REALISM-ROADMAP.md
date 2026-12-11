# Centipede realism upgrade series

Target: the near-beta v2 field runtime on top of the five fusion architectures and Scenario Lab. All additions must preserve individual identity, segment provenance, fusion graphs and scenario serialization.

## Series 1 — Articulated anatomy
- Paired walking legs on each trunk segment, a travelling metachronal wave, two antennae and differentiated forcipules.
- Heritable leg length, antenna length and body flexibility.
- Body joint spacing responds to inherited flexibility.
- Geometry is derived from existing articulated body points; no duplicate body state.

## Series 2 — Contact ecology and biomechanical primitives
Implemented as deterministic, separately testable mechanics in `organisms/centipede-biology.js`:
1. Terrain-following foot placement with elevation and surface-normal sampling.
2. Substrate-dependent traction from moisture, sediment, water depth and rockiness.
3. Stance slip calculation based on foot-placement demand versus available grip.
4. Body undulation coupled to flexibility and turning input.
5. Substrate vibration pulses with distance attenuation and directional sensing.
6. Pheromone deposition, decay and local gradient sampling.
7. Paired ocelli sampling light intensity and left-right direction.
8. Mandible/prey grip and feeding-progress primitive.
9. Threat response with curling, bracing and forcipule deployment state.
10. Segment-local integrity, appendage-loss threshold and staged regrowth state.

The module is intentionally independent of renderer and world storage. Runtime integration must pass the existing terrain/environment samples and authoritative prey/damage events into these functions; do not create parallel combat, food or health ledgers. The primitives are unit-tested, but full live-world integration and Android performance validation remain release gates.

## Series 3 — Paradigm shift: organisms as embodied, predictive ecological systems
The goal is not to bolt on another list of behaviours. Replace the current mostly stimulus-response organism loop with a coherent body-world control architecture:
- **1. Morphological computation:** body shape, leg compliance and segment coupling perform part of the control computation physically.
- **2. Predictive sensorimotor loops:** a compact forward model predicts contact, slip, prey motion and turning consequences; behaviour selects actions by prediction error, not just nearest-target attraction.
- **3. Distributed segment nervous system:** local segment ganglia coordinate adjacent legs and reflexes, while a slower head-level controller handles navigation, mating and social choices.
- **4. Active perception:** antenna sweeps, head yaw and probing steps are chosen to reduce uncertainty before committing to movement.
- **5. Mechanochemical memory:** pheromone, vibration and substrate traces become a shared external memory that persists beyond any one organism.
- **6. Embodied developmental plasticity:** repeated loading, injury and substrate use alter local musculature/cuticle/appendage expression, with only heritable changes passed through genetics.
- **7. Energetic action economics:** every behaviour has explicit metabolic and mechanical cost; gait, posture and sensory effort adapt to energy reserves and thermal conditions.
- **8. Ecological niche construction:** organisms modify microterrain, trails, shelters and resource access, creating feedback between behaviour, environment and evolution.
- **9. Fusion as a new control regime:** fused colonies retain member-level identity but coordinate through shared sensory channels, load distribution and task-specialised local controllers. Fusion must create emergent capabilities, not just larger hitboxes.
- **10. Evolutionary experiments as causal science:** Scenario Lab gains controlled perturbations, paired seeded runs, lineage tracking and metrics for prediction, coordination, energetic efficiency and ecological impact.

### Series 3 architecture gates
- One authoritative state per physical quantity; no renderer-owned or AI-owned duplicate health/energy/position.
- Deterministic fixed-step updates and replayable random streams.
- Neural/genome compatibility through versioned adapters, never silent input-index shifts.
- Fusion provenance survives every local controller, appendage and injury.
- CPU/GPU boundaries are explicit; no per-organism GPU readback in the hot loop.
- Compare against the current controller using paired seeds and confidence intervals, not attractive screenshots.

## Acceptance gates
- Deterministic unit tests for geometry, gait, traits, sensing, injury and state transitions.
- No mutation of organism state during rendering.
- No allocations proportional to world area per frame.
- Scenario JSON and runtime saves round-trip without losing existing traits or fusion provenance.
- Android Adreno 710 visual/performance soak before calling a slice release-ready.


## Series 3 — Embodied Predictive Ecology (implemented primitives)
A new deterministic module, `organisms/embodied-ecology.js`, provides ten independently testable foundations:
1. Predictive motion and prediction-error updates.
2. Action scoring by goal error, cost and uncertainty.
3. Segment ganglia with neighbour coupling and local reflex state.
4. Active probing driven by uncertainty and contact risk.
5. Directional probe selection from bilateral evidence.
6. Decaying ecological memory for chemical traces and vibration pulses.
7. Local developmental plasticity from mechanical loading and injury.
8. Explicit action-energy cost and energy-aware effort scaling.
9. Niche-construction traces on environment state.
10. Fusion signal aggregation and comparable evolutionary trial metrics.

These are controller primitives, not yet a replacement for the live legacy controller. Integration must use a versioned controller adapter and preserve saved neural genome input/output contracts. Paired-seed evaluation is required before changing defaults.

## Series 4 — Organic morphology and physical world interaction (implemented primitives)
A new deterministic module, `organisms/centipede-physics.js`, provides:
1. Seeded segment-by-segment organic body profiles with bounded variation.
2. Catmull-Rom body spline sampling.
3. Smooth procedural body-surface sampling.
4. Travelling appendage gait phase and articulated leg poses.
5. Circle-circle contact geometry.
6. Mass-weighted impulse resolution with restitution and friction.
7. Circle-to-segment contact for elongated entities.
8. Terrain projection and slope-aware velocity response.
9. Soft plant contact with organism displacement and plant bending.
10. Spatial-cell segment collision candidate generation and impact-damage response.

The new physics module is currently an isolated, tested foundation. It is not yet wired into the authoritative world tick; existing `updateCentipedeBodies` remains the live body/collision path. Do not enable both solvers on the same contacts. Integration should consolidate contact generation and resolution into one owner, add terrain/plant/organism collision ordering, and validate stability under dense fusion scenarios.

## Release gates
- Run all Node tests and syntax checks on the branch.
- Inspect failures rather than weakening tests.
- Integrate new primitives into the authoritative simulation update before claiming live behaviour changes.
- Preserve existing five fusion topologies, scenario editor data, neural genome compatibility and save migration.
- Profile dense contact scenarios on Android Adreno 710; broadphase must avoid all-pairs segment collision and per-frame unbounded allocations.


## Series 5 — Head-centred organism HUD
Implemented in `organisms/activity-visualization.js` and drawn after each organism's head/body render:
- All indicators share the centipede head as their origin.
- Movement uses cyan V chevrons on an implied outer circumference; purple sensory ticks share that circumference slightly inward.
- A green intent ring fills when an authoritative action progress value exists and pulses for active actions without a numeric progress field.
- A single solid social glyph pulses at the centre: speech bubble for socializing, heart for mating, plus for fusion.
- Compact status bars: hunger pressure (orange, left), thirst (blue, right), energy (yellow, top), age-stage progression (purple, second top), health (red, underneath), and bidirectional mood (bottom).
- HUD sizing is compensated for camera zoom and is rendered over the head sprite.
- The renderer remains read-only and tick-driven.

Data limitations are explicit: the current runtime has no independent hunger accumulator, so hunger is estimated from energy reserve; mood uses an authoritative `agent.mood` when present and otherwise a display-only valence estimate from energy, thirst, health, thermal stress and socializing. Juvenile/adult/elder/ancient progress is an age-band display only; it does not change reproduction, growth or lifespan. These proxies must not be treated as new simulation state. The existing 26-entry activity catalogue remains the canonical event vocabulary; entries without producers remain catalogued, not active.

## Series 6 — Terrain-coupled locomotion (first integrated slice)

Integrated into the near-beta runtime:
- `terrainSurfaceAt` provides bilinear elevation and moisture sampling, local slope estimates, biome-aware traction and roughness.
- The terrain renderer uses continuous hillshading and moisture modulation instead of coarse 1/8-step lighting bands.
- The authoritative movement tick applies a bounded substrate response to organism velocity. Wetlands, saturated ground and water reduce traction; rocky and dry surfaces retain more grip; slopes add a small bounded load/downhill bias.
- The response reuses existing environment fields and authoritative organism velocity. It does not introduce a parallel movement state or a second collision solver.

Validation additions:
- Terrain sampling remains finite and bounded at map edges.
- Bilinear interpolation is tested.
- Substrate response preserves movement direction and distinguishes low- from high-grip surfaces.

The articulated body solver now also accepts optional terrain and shoreline projection callbacks. Trailing segments that cross into water are projected toward nearby land during constraint iterations, preventing long bodies from visually/physically cutting straight across the shoreline. The head retains its existing authoritative shoreline handling. This is still not a complete rigid-body or deformable-terrain solver; explicit foot-ground contact, water buoyancy and body-ground normal forces remain follow-on work.
