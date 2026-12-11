# Centipede realism upgrade series

Target: the near-beta v2 field runtime on top of the five fusion architectures and Scenario Lab. This work extends the existing organism model and keeps individual identity, segment provenance, fusion graphs and scenario serialization intact.

## Slice 1 — Functional arthropod anatomy
- Paired walking legs on each trunk segment, animated as a posteriorly travelling metachronal wave.
- Two sensory antennae and differentiated first-segment forcipules.
- Heritable leg length, antenna length and body flexibility.
- Body joint spacing and leg stride respond to inherited flexibility.
- Geometry is derived from the existing articulated body points; no second body state is introduced.

## Next slices
1. **Locomotion biomechanics:** terrain-aware foot placement, alternating tripod/metachronal gait variants, turning wave propagation, traction and slip, and body undulation coupled to leg phases.
2. **Sensory biology:** paired antennae now sample bilateral contact and a decaying plant-chemical gradient; the new signals occupy four appended neural inputs. Follow-on work adds ocelli/compound-eye field of view, substrate vibration and water/temperature sensing.
3. **Feeding and defence anatomy:** mandible/forcipule interaction, prey restraint, grooming, threat displays, curling and defensive leg/spine postures. Keep damage and predation accounting authoritative.
4. **Segment physiology:** segment-specific health/injury, limb loss/regrowth where biologically justified, spiracle/respiration representation and age-dependent cuticle hardening.
5. **Development and sexual dimorphism:** instar/moult stages, leg/segment development, mature gonopod structures and species-dependent segment counts. Preserve the existing morphology inheritance tree and scenario schema.
6. **Fusion compatibility:** render and simulate appendages per original member and segment owner; ensure shared trunks, serial links and modular colonies do not duplicate legs or lose provenance.

## Acceptance gates
- Deterministic unit tests for geometry, gait, trait inheritance and edge cases.
- No mutation of organism state during rendering.
- No additional per-frame allocations proportional to world area; cull off-screen organisms before appendage work.
- Visual and performance soak on Android Adreno 710 before calling the slice release-ready.
- Scenario JSON and runtime saves continue to round-trip without losing new traits.

## Ten follow-on refinements
1. Ground each tarsal tip against local terrain height and slope.
2. Compute traction from substrate moisture, sediment and water depth.
3. Add stance/swing phases with planted-foot slip detection.
4. Couple body undulation to the travelling leg wave during turns.
5. Add substrate vibration pulses from footsteps and impacts.
6. Add short-range pheromone deposition and species-specific trail following.
7. Give the head a pair of ocelli with light-direction sampling.
8. Add mandible contact, prey grip and a distinct feeding posture.
9. Add threat displays, curling and defensive spine/leg deployment.
10. Add segment-local injury, appendage loss and staged regrowth with fusion-owner provenance.
