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
2. **Sensory biology:** antenna contact sampling, ocelli/compound-eye field of view, chemical trail memory, substrate vibration and water/temperature sensing. Sensory structures should feed the existing neural inputs rather than bypass the controller.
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
