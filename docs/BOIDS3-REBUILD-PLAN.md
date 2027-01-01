# Boids3 Rebuild: v2 Production Baseline

## Decision

The rebuild starts from the exact v2 production commit `f5be6cbfd98fd9a8ec30346c646ca25ee79c1177` on `main`. The existing `boids3` branch is retained as an experimental donor and is not merged wholesale. The v2 production branch is not modified.

Working branch: `boids3-rebuild`.

## Why this baseline

The current v2 source contains the fuller application shell and navigation, centipede appearance and segment-art renderer, development and reproductive biology, kinship, grooming, parasitism, physiology, expanded plant interactions and the existing combat stack. The previous Boids3 branch began from the earlier reboot snapshot and had omitted or replaced parts of that accumulated system.

## Porting rules

1. Keep the v2 runtime, menus, assets, parameter definitions and biological lifecycle as the default source of truth.
2. Port only isolated Boids3 improvements that pass compatibility and regression checks.
3. Prefer extending existing v2 modules over introducing parallel implementations.
4. Preserve v2 settings keys and scenario/save compatibility unless a deliberate migration is tested.
5. A subsystem is not complete until its behaviour is observable in the live simulation, not merely exported or unit-tested.
6. Do not delete or rewrite the existing v2 branch, historical branches or PRs.
7. No deployment to the v2 production URL from this branch.

## Port order

### R0. Baseline and integration safety
- Restore v2 production as the working base.
- Capture the v2 navigation and menu inventory.
- Verify current tests and benchmark baselines before adding more systems.
- Establish branch-specific CI.

### R1. Articulated body physics
- Port the Boids3 advanced segment solver.
- Integrate it behind the existing v2 centipede update boundary.
- Preserve v2 morphology, segment artwork, development and trail semantics.
- Test link constraints, bend preservation, collision response, finite geometry and visible travelling undulation.

### R2. Centipede locomotion and identity
- Retain v2 anatomy, sprite layers and developmental stages.
- Integrate terrain-aware foot placement and traction without replacing v2 body rendering.
- Validate distinct gait patterns across body size, speed, terrain and aquatic/terrestrial contexts.

### R3. Feeding and social ecology
- Preserve existing v2 foraging, carcass, plant, kinship and grooming systems.
- Add explicit resource competition, feeding-state transitions and observable food-sharing/stealing behaviours.
- Ensure hunger and nutritional state influence target choice and risk.

### R4. Combat and injury
- Extend existing v2 combat and predation modules rather than bypassing them.
- Integrate segment-local damage, tail autotomy and detached-tail consumption into existing carcass accounting.
- Integrate back mounts, neck bites, wrestling and escape with movement, injury, energy and death finalisation.

### R5. Reproduction and development
- Preserve v2 mate selection, courtship, gestation and parental care.
- Extend offspring and segment development with visible, testable stages.
- Verify mate choice, pair interruption, successful conception, birth, juvenile growth and inherited morphology.

### R6. Navigation and laboratories
- Restore the full v2 menu and panel organisation before adding new top-level destinations.
- Add combat, scenario and observatory capabilities as integrated panels or contextual actions.
- No capability may disappear merely because its navigation label changed.

### R7. Performance and release
- Run deterministic browser tests and benchmarks.
- Verify narrow mobile layout and touch controls.
- Perform Moto g57 testing for startup, sustained simulation, touch, combat and memory.
- Deploy only after all release gates pass.

## First port landed

- Added `organisms/centipedes_advanced.js` from the prior Boids3 branch.
- Added its articulated-body regression tests.
- Routed the v2 runtime's body-update call through the advanced solver while retaining the v2 centipede morphology and rendering modules.
- This is source integration only. CI and visual/device validation are still pending.

## Acceptance rules

- No missing or stale menu destinations.
- No regressions to v2 segment art, morphology, development, feeding, reproduction, plant guilds, or observatory.
- Centipede body articulation and locomotion must be visible at ordinary field zoom, not only in a diagnostic view.
- Combat outcomes must update the same authoritative health, injury, segment, carcass and lifecycle state as the ecology.
- Test pass is not visual verification. Desktop performance is not Moto g57 performance.
- Any fallback or unsupported action must be visible and explicit, never silently reported as success.
