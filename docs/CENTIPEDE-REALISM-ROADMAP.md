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
