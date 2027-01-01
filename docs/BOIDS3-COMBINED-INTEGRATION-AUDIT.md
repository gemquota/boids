# Boids3 Rebuild: Combined Integration Audit

Audit date: 2027-01-01  
Target branch: `boids3-rebuild`  
Baseline: v2 production commit `f5be6cbfd98fd9a8ec30346c646ca25ee79c1177`

## Verdict

The first articulated-body port is wired into the live simulation update path, and both branch CI workflows pass. The rebuild branch retains the v2 navigation shell and biological systems. The remaining high-value donor work is locomotion refinement and combat/feeding interaction, but the donor modules must be adapted to v2 state contracts rather than copied over wholesale.

No production deployment or device-level visual validation has been performed.

## 1. CI verification

The two workflows triggered by the initial rebuild commits both completed successfully:

- Full test workflow: run `53061105829`, job `test`, conclusion `success`.
- Baseline test workflow: run `53061101740`, job `test`, conclusion `success`.

Both executed `npm test`. This establishes automated-suite success for the branch at those runs. It does not establish visual fidelity, runtime performance on mobile, or feature parity by itself.

## 2. Articulated-body solver audit

### Runtime wiring

`app.js` imports the v2 centipede module for morphology, sprite selection, trail sampling and development helpers. It separately imports `updateCentipedeBodies` from `organisms/centipedes_advanced.js` as `updateAdvancedCentipedeBodies`.

The advanced solver is called in the simulation update path after the movement, feeding/foraging, plant competition, parasitism and grooming updates. The call supplies world bounds, simulation tick and dt, and terrain sampling/projection callbacks outside gauntlet mode. Foot traction is then applied, followed by body-wall collision resolution and shared-trunk geometry updates.

This is a real runtime integration, not an unused import.

### Dependency and state contract

- The solver's `contact-physics.js` dependency is present on the rebuild branch.
- The solver builds `agent.bodySegments` from the existing `segmentTrail` and current `segments` count.
- It preserves the head anchor at the authoritative organism position, applies travelling lateral undulation, carries impact deformation across ticks, resolves inter-body contacts, applies link/bend constraints and updates segment headings.
- The renderer continues to use the v2 centipede morphology and appearance modules. The advanced solver does not replace the v2 sprite/art pipeline.

### Automated coverage

`tests/centipede-body-solver.test.mjs` covers finite articulated chains at requested segment counts, inter-organism contact state, travelling lateral undulation, anchored-head distance correction and bounded bend correction.

### Known limitations

- The tests establish geometric and state invariants, not that the body looks convincingly biological at ordinary camera zoom.
- No frame-time benchmark specific to the Moto g57 has been recorded.
- The solver's contact and constraint behavior still needs visual inspection under dense multi-centipede contact, tight turns, terrain edges and maximum segment counts.
- Therefore R1 is code-integrated and CI-verified, not visually accepted.

## 3. Navigation and panel parity

The rebuild branch's `index.html` has the same blob SHA as v2 `main` at the audited baseline: `d707c1b0a879d8ce7930004b91fc327fccbf0117`. The shell has not been replaced by the older Boids3 navigation.

Primary destinations:
- World (`FIELD`)
- Organisms (`DNA`)
- Insights (`OBSERVATORY`)
- Scenario Lab (`SCENARIOS`)

More menu:
- Flora DNA (`PLANTS`)
- Analysis (`ANALYSIS`)
- Neural (`NEURAL`)
- Settings (`SETTINGS`)

The FPS control also opens the Performance panel (`PERF`). The panel renderer in `app.js` has matching branches for these destinations. This inventory is the parity baseline; future additions must not remove or silently rename these routes.

## 4. Donor-to-v2 comparison

| Area | v2 baseline | Boids3 donor | Decision |
|---|---|---|---|
| Body articulation | Existing centipede trail/body model and v2 renderer | Advanced constraint/contact solver | Keep the solver port; retain v2 morphology and rendering |
| Appendage anatomy | Metachronal leg pose, appendage geometry, foot traction and drawing | Expanded appendage drawing options | Keep v2 anatomy as the default; compare visual output before adopting donor-only options |
| Grounded locomotion | Existing metachronal gait and traction | `centipede-locomotion.js`: world-anchored stance feet, adaptive swing, grounded leg targets and render segments | Candidate next port; do not run as a second independent gait controller |
| Feeding/ecology | Existing foraging, plant-node feeding, thirst, meat chunks, plant contests and ecology lifecycle | Donor behavior module provides percept/steering helpers | Preserve v2 feeding/ecology; adapt only discrete missing behaviors |
| Combat/predation | Larger v2 predation module with meat-chunk lifecycle and host-side injury/death handling | Donor combat engine/adapter and predation changes | Port missing maneuvers as adapters into v2 lifecycle; do not replace v2 predation |
| Reproduction/development | Larger v2 reproduction module, kinship and developmental systems | Smaller donor reproduction module | Retain v2 implementation; selectively port independently tested behavior only |
| Art/morphology | v2 centipede sprite progression and appearance pipeline | Donor morphology variants and solver-side geometry | Keep v2 assets/rendering as source of truth |

The donor's grounded-foot locomotion is the clearest next candidate. Its contract is renderer-independent and exposes `advanceGroundedFoot`, `centipedeGaitParameters`, `buildGroundedLegTargets`, `groundedLegRenderSegments` and `drawGroundedCentipedeLegs`. It should be integrated behind the existing anatomy interface or replace a specific gait stage after comparison, not layered on top of the current foot-traction controller.

The donor combat system includes additional moves and grapple-style interactions, but v2 already owns combat lifecycle, injury, meat chunks and reproduction. Any back-mount, neck-bite, wrestling, segment severing or detached-tail consumption port must route damage, death, carcass mass and consumption through those v2 systems.

## 5. Safe integration order

1. Keep the advanced solver and its tests as the only new body-physics implementation.
2. Add grounded-foot locomotion behind the v2 anatomy/rendering contract, with a feature flag for A/B comparison.
3. Extend v2 feeding/foraging with explicit food competition and feeding-state behavior, preserving plant-node and meat-chunk accounting.
4. Adapt donor combat maneuvers to v2 injury, segment damage, autotomy, detached-tail carcass and consumption state.
5. Extend existing v2 reproduction/development only where a concrete donor behavior is missing.
6. Restore no old navigation code: retain the verified v2 menu and add new panels only when their behavior is complete.
7. Run CI after each integration group, then perform desktop visual QA and Moto g57 touch/performance QA before any release deployment.

## Acceptance gates

- Both CI workflows pass on the latest branch head.
- Every v2 navigation destination remains reachable and its panel renders.
- Body articulation is visibly undulating at ordinary zoom without self-intersection or unstable contact.
- Grounded feet visibly plant, swing and respond to terrain without fighting the existing gait controller.
- Feeding competition, injury, severing and detached-tail consumption reconcile energy, mass and death state.
- Reproduction and juvenile growth remain functional.
- Mobile layout and sustained simulation performance are verified on the Moto g57.
- No production deploy is made until these gates are met.
