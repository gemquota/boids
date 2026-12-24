# Boids 3: baseline audit and migration plan

Status: **active migration; ecology, centipede locomotion, tail-hook autotomy, and live back-mount integration are on boids3; not deployed or device-verified**.

- Repository: `gemquota/boids`
- New working branch: `boids3`
- Baseline: `reboot/ecosystem-evolution`
- Baseline commit: `a5edce995d17e25f306631f01e34edad0af09802`
- Existing production/main remains untouched: `f5be6cbfd98fd9a8ec30346c646ca25ee79c1177`
- Centi reference: `gemquota/centi` main at `b3a945ea7ec54304437816f9596ef748d10024ce`

This is a controlled migration, not a blank-slate rewrite and not a deployment. Do not publish this branch until the acceptance gates below pass.

## 1. Source-of-truth decision

Boids 3 will be developed in this repository on the `boids3` branch. The first code baseline is the fast `reboot/ecosystem-evolution` snapshot because it is the user's preferred responsive reference and has a small, explicit architecture:

- `core/`: simulation lifecycle and flocking.
- `organisms/`: optional ecology, genetics, neural and organism behaviour.
- `labs/`: isolated analysis and observatory tools.

The baseline is not assumed to be feature-complete. It is the performance control and stable starting point.

The current `main` branch is preserved as a feature source and historical reference. It is not merged wholesale into Boids 3. The original Boids 1 implementation and all existing branches remain untouched. Do not delete or rewrite existing branches during this migration.

Centi remains the source reference for the standalone centipede arena and combat behaviour. Its renderer/game loop is not to be transplanted wholesale into the ecology runtime.

## 2. Repository comparison: verified findings

### Reboot baseline

The reboot branch is a standalone browser app with no package manager build step and no external runtime dependency. Its package script is `node --test tests/*.test.mjs`.

The documented and code-visible feature set includes:

- 500-agent seeded starting population and live field controls.
- Core spatial-grid neighbour lookup, movement, reproduction, ageing and bounded population.
- 36-input evolved neural networks, ray-cast vision and target memory.
- Hereditary traits, mutation, selection, speciation and lineage.
- Centipede growth and morphology, collision predation, injury, defensive clashes and carcass feeding.
- Plant genetics, branching growth, spores, habitat fields, grazing and biome presets.
- Climate, day/night, thermal stress and water targets.
- Field, DNA, plant and Observatory/analysis panels, overlays, touch pan/zoom, inspect, pause/reset and JSON export.

The reboot architecture already contains important isolation rules: Core imports neither organism extensions nor labs; extensions use serialisable data/callback boundaries; missing extensions should fall back to baseline behaviour.

### Current Boids main

The current main branch is not a small incremental update to reboot. Comparing the two refs reports **605 commits ahead on main and 6 commits behind**, with extensive divergence. The diff includes:

- Scenario system and expanded application/UI.
- Centipede anatomy, locomotion, senses, combat and contact-physics modules.
- Parametric visualisation module.
- Fusion and neural-fusion systems.
- Attachments/parasitism, kinship, grooming, physiology and field ecology.
- Plant physics, plant competition, expanded reproduction and predation.
- Gauntlet/arena modules, many additional tests and a changed HTML shell.

This is a large feature reservoir, not a safe merge candidate. Features must be selected individually and adapted to the reboot contracts.

User-reported defects in the current deployment:
- Parameter sliders are broken.
- Simulation performance is poor/laggy.
- Recent deployment/module-cache mismatch caused a startup error.

The source diff alone does not prove the cause of those runtime defects. Slider root cause and performance regression still require targeted reproduction/profiling on the actual target device.

### Centi main

Centi contains a self-contained `centipede-arena/` with vendored Three.js modules, 2D/3D rendering, combat physics, mobile controls, grapple/back-mount phases, rear-up/jump, timed parry, autotomy and knock-off actions.

Centi's `combat/PORTING.md` explicitly says the integration contract exists but the combat implementation has **not yet been extracted as a complete host-independent combat engine**. The document identifies Boids' existing centipede physics and shared contact solver as foundations to reuse. Therefore:
- The standalone arena is a reference/demo, not proof of an integrated ecology combat engine.
- Keep the standalone arena runnable as a parity harness.
- Extract deterministic combat rules and state transitions behind a renderer-free interface.
- Adapt collisions to Boids' shared contact records/impulse solver rather than introducing a second competing solver.
- Return validated commands/events to the host; snapshots are not authoritative state.
- Do not assume the historical 2,400-channel parametric visualiser exists. Search of current main did not verify that number/API. The current main contains a `parametric-visualization.js` module, but its actual channel count and mapping must be measured from source before integration claims.

## 3. Migration matrix

| System | Decision | Rule |
|---|---|---|
| Reboot Core | Keep as foundation | Preserve deterministic lifecycle, grid lookup and baseline fallback. |
| Reboot ecology/genetics/neural | Keep initially | Establish performance baseline before adding more complexity. |
| Reboot plants/environment | Keep initially | Profile field updates and rendering separately. |
| Current v2 scenarios/gauntlet | Selectively port | Preserve useful scenarios without importing the entire v2 app shell. |
| Current v2 centipede anatomy/physics | Selectively port | Reuse only after contract and performance tests. |
| Current v2 fusion/neural fusion | Defer behind optional extension | No cost in baseline mode; validate independently. |
| Current v2 parametric visualisation | Audit and adapt | Verify real channel schema and runtime cost; no invented 2,400 dependency. |
| Centi arena | Preserve as standalone harness | Port mechanics, not Three.js page/runtime wholesale. |
| Boids 1 | Archive/reference | Never delete; use only to recover missing proven behaviour. |
| Current v2 deployment | Preserve, do not extend | Keep available for reference/rollback until Boids 3 proves parity. |

## 4. Performance and UI audit plan

No claim is made yet that the reboot is faster under an identical workload; it is the user's reported responsive reference. Establish reproducible measurements before porting.

Run the same seeded scenarios and device/browser conditions on reboot and v2:
1. Startup and first interactive frame.
2. Warm steady-state frame time (median, p95 and worst).
3. Simulation update time separated from render time.
4. Agent count, live/dead count, plant count, segment count and active overlays.
5. CPU time and memory growth over a fixed run.
6. Input-to-visible-response latency for sliders, pause and camera gestures.
7. 2D and 3D arena costs separately, with arena disabled/enabled.

Use identical seeds, viewport, population, simulation settings and duration. Record the Moto g57 results. Do not use desktop FPS as a substitute.

Slider audit:
- Identify every input and its state owner.
- Verify min/max/step/value, label layout and pointer/touch event handling.
- Verify values update the simulation without stale closures or rerender/rebuild storms.
- Verify persistence and reset semantics.
- Test narrow mobile width and safe-area insets.
- Add interaction tests for each parameter control family before restyling.

Performance gates for each port:
- Baseline mode must retain reboot responsiveness.
- Optional systems must be disableable and must not block Core.
- No per-frame DOM creation or avoidable full-population sorting/scanning.
- Spatial queries must use bounded/local indexes where appropriate.
- Rendering LOD must respond to zoom and entity count.
- Any feature that fails the budget stays behind a disabled flag until fixed.

## 5. Boids 3 architecture and release rules

1. One canonical development branch: `boids3`.
2. One release branch/target only after acceptance; do not point Pages at experimental branches.
3. No direct commits to production `main` during migration.
4. Every port is a small PR with tests and a visible demo.
5. Every release records commit SHA, build ID and source branch in the UI/about panel.
6. Cache-bust versioned module imports as part of release generation, not as emergency hand edits.
7. Keep the last known-good deployment and a one-step rollback.
8. A green test workflow means tests passed, not that mobile runtime behaviour is verified.
9. Never mark a subsystem integrated until its host behaviour is demonstrated end-to-end.

### Combat host adapter boundary (first pass)\n\n- Added `combat/host-adapter.js` to validate renderer-free command envelopes and apply the first host-safe effects: grapple damage, grapple throws, back-mount release launches, and grapple-break recoil.\n- Damage uses the existing Boids organism fields (`health`, `injury`, `lastDamage`, `lastAttacker`, `dead`, `deathTick`, `consumedBy`) observed in `organisms/predation.js`.\n- Stun and invulnerability are namespaced (`combatStun`, `combatInvulnerability`) rather than pretending existing movement code already consumes them. They are recorded, not yet behaviourally enforced.\n- Commands with missing/dead participants are rejected. Optional command IDs are deduplicated; callers must supply stable IDs to obtain retry protection. Commands without IDs remain at-most-once only by caller discipline. Unknown commands are explicitly unsupported.\n- This adapter is tested in isolation and is **not wired into the live app loop**. The existing `updateCombat` path remains authoritative until attack-state, grapple-state, and segment-loss integration can be completed without double-applying damage.\n\n## 6. Ordered work plan

### Phase 0 — Freeze and inventory
- Keep main, reboot, Boids 1 and Centi intact.
- This branch is the only Boids 3 working line.
- Capture the exact baseline commit and source inventory.

### Phase 1 — Reproducible baseline
- Run the reboot test suite and record its result.
- Add a small performance harness with deterministic seeds and workload presets.
- Capture Moto g57 baseline measurements.
- Reproduce slider failure and lag in current v2; isolate causes rather than guessing.

### Phase 2 — Stable Boids 3 shell
- Keep the reboot UI and controls as the initial shell.
- Fix only verified UI defects.
- Add build identity, fatal-error reporting and a diagnostics panel.
- Keep the app independently runnable as static files.

### Phase 3 — Feature ports, one at a time
Suggested order:
1. Highest-value current v2 ecology/biology features that pass contract and performance review.
2. Centipede body/anatomy and contact improvements.
3. Centi combat extraction and host adapter, validated against standalone arena scenarios.
4. Scenario/gauntlet presentation.
5. Fusion and parametric visualisation as optional modules, after independent profiling.

### Phase 4 — Acceptance and deployment
- Automated unit/integration tests pass.
- No startup errors or missing module exports.
- Slider touch tests pass on mobile viewport.
- Baseline and feature-enabled performance budgets pass on Moto g57.
- Combat parity tests pass against Centi harness.
- Only then publish Boids 3 to a separate Pages path. Do not replace v2 until the new deployment is verified on-device.

## 7. Immediate next tasks

1. Run the reboot baseline tests from this exact commit and preserve the output.
2. Add deterministic performance fixtures for 500, 1,000 and 2,000 agents, with plants and centipedes measured separately.
3. Inspect current v2 slider construction/state binding and reproduce the mobile layout failure.
4. Profile current v2 hot paths against reboot with matched seeds and workloads.
5. Audit all current-main additions against this migration matrix and rank by value, dependency, risk and measured cost.

**Current status:** the `boids3` branch exists from the reboot baseline and this migration specification is recorded. No simulation code has been ported, no existing branch has been deleted, and no deployment has been triggered.


## 8. Follow-up findings (2026-12-22)

### Confirmed v2 slider layout defect

Source inspection of current `main` confirms a concrete CSS cause for the reported broken parameter sliders:

- `.panel button{display:block;width:100%;...}` applies to every button inside the settings panel.
- The parameter slider row is a horizontal flex container containing a MIN button, a range input and a MAX button.
- The `.bound-edit` rule sets flex sizing but does not override the inherited `width:100%` from `.panel button`.
- Consequently both bound buttons request the full panel width inside the same flex row, leaving the range input compressed/overflowing. This matches the reported slider layout failure.

Boids 3 now explicitly constrains the bound buttons to `width:auto; flex:0 0 auto` and gives the range input `flex:1 1 0; min-width:0; width:auto`. A regression test checks these layout constraints. This is a source-level fix; it has not yet been verified on the Moto g57, and it has not been applied to v2 main.

### Combat extraction boundary clarified

Centi main contains `combat/adapter-contract.js` and `combat/PORTING.md`. The contract converts host organisms into renderer-free snapshots and defines data-only commands. Centi explicitly states that its full combat implementation has not yet been extracted as a complete host-independent engine.

Boids main separately contains `organisms/centipede-combat.js` and `organisms/centipede-combat-adapter.js`, including timed move windows, melee hit checks, armour mitigation, normalized-health damage, segment severing, parry and special-move event descriptors. This is a useful existing kernel, but it is not evidence of complete parity with Centi's fight demo. In particular, the adapter currently applies damage directly to target snapshots/objects and emits effect events; host integration must still implement and validate venom, pull, tremor, grapple and mount effects against Boids' authoritative physics and lifecycle.

Therefore the Boids 3 port should treat the Boids kernel as an existing candidate implementation, compare it against Centi's live arena behaviour, then adapt it to Centi's versioned snapshot/command boundary and Boids' shared contact solver. Do not describe the combat system as fully integrated yet.

### Deterministic performance harness

Added `benchmarks/baseline.mjs` and the `npm run bench` script. It measures the reboot Core update loop at 500, 1,000 and 2,000 agents with a fixed seed, fixed 1200×800 world, 20 warm-up frames and 120 measured frames, reporting median, p95 and worst frame time. The Boids 3 workflow now runs this harness after syntax checks and tests. These numbers are for regression comparison on the GitHub Node runner only; they are not Moto g57 browser performance claims.

### CI status

The Boids 3 workflow is now triggering on pushes to `boids3`. Run `50863801868` completed successfully: `node --check app.js` and `npm test` both passed, including the slider layout regression test. This verifies the repository checks on GitHub's Ubuntu runner; it does not verify rendering or touch interaction on the Moto g57.


Latest GitHub-runner core benchmark (run [50863997267](https://github.com/gemquota/boids/actions/runs/50863997267), success):

| Agents | Median ms | p95 ms | Worst ms |
|---:|---:|---:|---:|
| 500 | 0.938 | 1.480 | 1.874 |
| 1,000 | 2.207 | 3.304 | 3.823 |
| 2,000 | 5.768 | 6.468 | 6.984 |

These are host-runner Core-only update timings. Rendering, ecology extensions, plants, neural evaluation and Centi combat are not included. They establish a repeatable reference, not a mobile performance guarantee.


### Ecology and plant-growth profiling

Added a measured field-ecology candidate using the reboot habitat API (28×18 = 504 fields) and staged the current-main advanced plant genetics as a separate candidate module. Both remain isolated from the running Boids 3 app until validated.

GitHub Node runner, 700 plants × 20 nodes, 20 warm-up + 120 measured frames:

| Workload | Median ms | p95 ms | Worst ms |
|---|---:|---:|---:|
| Bounded field ecology + reboot plant growth | 0.367 | 0.451 | 0.736 |
| Bounded field ecology + advanced plant growth | 0.569 | 3.220 | 3.636 |

The advanced plant-growth candidate is measurably more expensive and has occasional growth-frame spikes. Initial inspection found that it filtered and reallocated each plant's node array on every update, even when every node was already valid. The candidate now validates node arrays once per array identity using a WeakSet, preserving cleanup for newly loaded/replaced arrays while avoiding repeated allocation. A regression test covers stable array identity and malformed saved-node cleanup. The post-change benchmark is pending; no speedup is claimed yet.

These are isolated Node measurements, not a full browser frame profile. They do not include centipede body collision, flora physics, rendering, spores, neural controllers or touch UI.


### Ecology feature port: integrated into Boids 3 app

The bounded `advanceFieldEcology` module is now called in the Boids 3 simulation update immediately after `advanceEnvironment` and before plant growth. It updates local canopy shade, detritus/humus, cloud rainfall and wind fields, and returns carcass mass loss to soil. This is a bounded fields + plants + carcasses pass rather than an all-to-all plant/agent scan.

The advanced 13-guild plant genetics module has replaced the reboot plant genetics module in Boids 3. It retains the reboot app's fifth `parameters` argument and spore-release return contract. The original reboot plant lifespan threshold was deliberately preserved after a regression test caught the newer main-branch lifespan scale would postpone senescence. The plant node-array validation path now caches already-validated arrays by identity, avoiding a fresh filtered array on every growth tick. The staged duplicate candidate module has been removed.

Latest verified run: [50865778675](https://github.com/gemquota/boids/actions/runs/50865778675), success. `node --check app.js`, all 96 tests and the benchmark passed.

Current GitHub Node-runner measurements (120 measured frames after 20 warm-up frames):

| Workload | Median ms | p95 ms | Worst ms |
|---|---:|---:|---:|
| Core, 500 agents | 0.538 | 0.933 | 1.087 |
| Core, 1,000 agents | 1.329 | 2.037 | 2.370 |
| Core, 2,000 agents | 3.351 | 3.876 | 4.585 |
| Field ecology + advanced plant growth, 700 plants × 20 nodes | 0.268 | 1.625 | 2.890 |

Runner timings vary between jobs, so compare trends across repeated runs rather than treating one run as a hard device target. This remains a Node microbenchmark, not a browser/rendering/Moto g57 frame-time measurement. The app integration is committed on `boids3` but has not been deployed or device-smoke-tested.


### Centipede body solver port

A renderer-free comparative benchmark was added for 24 centipedes × 64 segments (1,536 total articulated segments), with 10 warm-up and 60 measured frames. On the GitHub Node runner, the reboot solver measured 9.856 ms median / 15.525 ms p95, while the advanced contact-aware solver measured 2.015 ms median / 2.362 ms p95 (about 4.9× faster median in this synthetic workload). The advanced solver also provides shared contact impulses, impact deformation, collision waves and persistent segment displacement.

Boids 3 now routes the app's body update through the advanced solver while retaining the reboot morphology, species and sprite API in `centipedes.js`. The existing segment-spacing and undulation settings are passed through, and the solver receives frame dt. The advanced solver remains separately testable. This is an app-source integration; browser visual parity and Moto g57 performance still require smoke testing. See [CI benchmark run 50866075614](https://github.com/gemquota/boids/actions/runs/50866075614).


### Centipede anatomy, gait, terrain locomotion and antenna-sense port

Ported three renderer-independent modules from current `main` into Boids 3:

- `organisms/centipede-anatomy.js`: alternating metachronal stance/swing gait, paired articulated legs, antennae, eyes and forcipules. The canvas renderer now draws the appendages for living centipedes when zoom is above 0.55 and the organism has more than one segment. This is intentionally zoom-gated to limit mobile draw cost.
- `organisms/centipede-locomotion.js`: terrain-sampled foot targets, planted stance anchors, swing trajectories, surface normals, height and traction. This module is ported and unit-tested, but is **not yet connected to the live 2D movement integrator**. Its height/normal outputs need a deliberate 2D terrain projection or a 3D renderer before they can be used meaningfully.
- `organisms/centipede-senses.js`: bilateral antenna contact and short-lived plant chemical-gradient memory. This module is ported and unit-tested, but is **not yet wired into the 36-input neural controller**. The controller's input schema must be extended/versioned or the antenna signals must be mapped into reserved inputs; silently appending inputs would invalidate existing genomes.

Added `tests/centipede-anatomy-locomotion-senses.test.mjs` covering gait phases, finite appendage geometry, terrain sampling and planted feet, paired grounded targets, and bounded bilateral/chemical antenna signals.

The renderer integration commit is `890000467ed4a6c314bd157b2a3f9d1475d29767`. The latest workflow for that commit was queued at the time of this audit update; the preceding module/test commit passed CI (run [50871552223](https://github.com/gemquota/boids/actions/runs/50871552223)). No browser visual smoke test or Moto g57 frame profile has been performed. The new limbs add draw calls proportional to visible segment count, so zoom gating is a temporary performance guard, not a proven device budget.


### Live terrain grounding and backward-compatible antenna reflex

The previously isolated locomotion and sensing ports are now connected to the simulation update path:

- The environment already contains a sampled elevation/moisture/water field. Boids 3 now samples it beneath each centipede foot target, stores terrain-aware grounded targets (height, surface normal, traction and material), and applies bounded stance-anchor traction to the body velocity. Water clears planted anchors; surface traction scales the impulse.
- Paired legs now use distinct stance-anchor keys, avoiding collisions between the two leg pairs on each segment.
- Antenna sampling now runs against nearby centipedes and nearby plants. Bilateral contact and the chemical gradient feed a separate reflex offset applied through the existing movement-control function. Contact also gently attenuates thrust.
- The evolved neural input vector remains exactly 36 values. No genome schema change, input reorder, or forced network migration was made.

Regression coverage now includes reflex direction/limits, preservation of the 36-value sensory vector, independent paired-foot anchors, and water anchor release. Latest workflow [50882493115](https://github.com/gemquota/boids/actions/runs/50882493115) passed syntax checks, all 105 tests, and the Node baseline benchmark.

Resolved in the 2026-12-24 follow-up: the field renderer now consumes the terrain-sampled hip/knee/foot targets and replaces the procedural leg strokes when valid grounded targets exist. The procedural anatomy renderer remains the fallback when grounded targets are absent. The environment's elevation is sampled for foot height, while the current 2D body solver uses traction impulses rather than full 3D vertical dynamics. The new per-agent sensory/foot-grounding work is not yet isolated in a dedicated performance benchmark, and there is still no browser or Moto g57 verification.


### First renderer-free combat engine extraction

Centi's fight page was audited at `gemquota/centi/fight.html`. Its `Centipede` class contains roughly 55 KB of entity logic mixed with audio, HUD, canvas/Three.js, global arena arrays and screen effects. Copying that class wholesale would import the standalone arena's global architecture into the ecosystem.

Boids 3 now contains the first deterministic, renderer-free combat kernel:

- `combat/adapter-contract.js`: versioned `centi-combat/1` snapshots and data-only command envelopes, ported from Centi.
- `combat/engine.js`: combatant state, frame-based cooldown/timer advancement, three-step primary combo selection, parry and dash windows, short recovery buffering, hit/adrenaline bookkeeping, and pure damage calculation for charge, armour and guard.
- `tests/combat-engine.test.mjs`: tests for deterministic timer transitions, three-hit progression, parry/riposte and dash/lunge windows, buffered input expiry, locked states, and damage mitigation.

Latest CI [50883038779](https://github.com/gemquota/boids/actions/runs/50883038779) passed syntax checks, all 111 tests, and the Node baseline benchmark.

**Integration boundary:** this is the first extracted kernel, not the complete Centi combat system and not yet connected to live Boids combat. The standalone fight implementation also contains back-mount scramble/coiling/neck-bite, mutual grapple leverage, autotomy, tail-hook sweeps, pounce telegraphs, vaults, burrow, venom, segment ragdolls and other mechanics. Those need to be extracted as explicit state transitions and host-validated commands in subsequent steps. No renderer, DOM, audio or arena globals were copied into the kernel.


### Back-mount grapple state extraction

Added `combat/grappling.js`, a deterministic, renderer-free state machine extracted from the Centi back-mount mechanics:

- Reciprocal attacker/victim mount records and conflict validation.
- Scramble → coiling → neck-bite progression.
- Rider gnaw damage commands and bite-depth progression.
- Victim escape through attack input, alternating heading/thrash progress, and wall-scrape pressure.
- Reciprocal release from either participant, with optional launch/stun command.
- Host-facing effects are returned as versioned data commands; the module does not mutate Boids organisms, render effects, or access arena globals.

Added `tests/combat-grappling.test.mjs` for reciprocal state, invalid/occupied mounts, turn-flip escape acceleration, phase progression, struggle escape, wall-scrape release and symmetric cleanup.

Latest CI [50883391674](https://github.com/gemquota/boids/actions/runs/50883391674) passed all 118 tests plus syntax and benchmark checks.

This is still an extracted subsystem, not live combat integration. The host must next validate and apply damage, launch, stun and death commands; mutual-roll physics and mandible-lock leverage are still outstanding.


The grapple extraction now also covers mutual-roll and mandible-lock states:

- Reciprocal mutual-roll records with duration, direction, roll phase and shared leverage.
- Reciprocal jaw-latch records.
- Wrench inputs update leverage and emit damage commands.
- Dash resolution supports three deterministic outcomes: reversal into a back mount, a damaging throw with launch/stun parameters, or a clean disengage with brief invulnerability.
- Added tests for leverage thresholds, command payloads and reciprocal cleanup.

Latest CI [50883600246](https://github.com/gemquota/boids/actions/runs/50883600246) passed all 121 tests. These mechanics remain host-neutral data transitions; Boids still needs a host adapter to apply the emitted physical effects and a parity harness against the Centi fight page.


### Centipede autotomy and regeneration kernel

Added `combat/autotomy.js` with deterministic tail-only segment severing and energy/health-limited regrowth. The kernel protects the head, reduces mass to the maximum consistent with the retained segment count, returns a detached-chunk snapshot, clears stale foot anchors, and restores segments gradually toward the pre-injury mass target.

Added `tests/combat-autotomy.test.mjs` for tail-only loss, head protection, dead-organism rejection, gradual recovery, and energy/health limits.

The combat host adapter now accepts the explicit `segment-sever` command, validates actor and target through the existing world roster, applies the severing transition, and stores detached chunk records in the namespaced `world.combatDetachedChunks` collection. Stable command IDs preserve retry idempotence. The chunk records are not yet converted into normal ecology carcasses, and no current attack automatically emits this command.

The kernel and host adapter remain isolated from the live app update loop. Do not describe autotomy as playable until combat attack resolution, chunk persistence/decay, body rendering, and regrowth timing are wired and verified together.


### Autotomy connected to the live growth and carcass lifecycle

The explicit `segment-sever` host command now converts the detached segment snapshot into the existing `world.meatChunks` format. It carries the severed point snapshot and segment count as metadata, plus position, inherited momentum, mass, radius, age, and source organism ID. Existing rendering, scavenging, meat decay, and field-ecology detritus processing therefore consume the chunk through their established path; no parallel chunk collection is needed.

The app update loop now advances `advanceCentipedeRegrowth` for living centipedes with an active regrowth record, then updates mass scale from the restored mass. The normal articulated-body solver sees the restored segment count on the same simulation update. Regrowth remains bounded by energy, health, and the inherited segment-growth trait.

This closes the detached-chunk lifecycle and the regrowth update hook, but does **not** yet make combat trigger autotomy automatically. No current attack emits `segment-sever`; hit-location mapping and a combat-to-host live integration path remain outstanding. The host adapter is still not invoked by the main app loop, so the command is available to a future attack resolver but not yet player-visible or ecosystem-playable. Browser rendering, decay balance, and Moto g57 performance remain unverified.


### Live tail-hook and back-mount integration (2026-12-22)

The posterior hit-location rule is now connected to physical predation. combat/tail-hook.js creates a command only when an attacker is close to a real tail segment and damage clears the threshold. The host adapter independently recomputes segment location, count, reach and sever count before applying autotomy. Head/trunk hits, weak hits, stale geometry and forged segment indices are rejected. Detached tissue is converted into the existing world.meatChunks format, and the organism's lost-segment counter and regrowth record are updated. The regular predation strike remains the single source of initial hit damage; tail-hook does not apply that damage a second time.

A live back-mount path is now integrated into organisms/predation.js:

- Qualified close-range centipede-on-centipede predation hits can establish a mount, with aggression/carnivory gates and a bounded random trigger.
- combat/live-grapples.js runs after movement and collision resolution on each combat update.
- Riders are anchored to an articulated body segment rather than the victim's head centre.
- Mounted victims have reduced movement authority and spin/turn response.
- Alternating heading changes accumulate escape pressure.
- Repeated contact with the bounded world edges produces wall-scrape escape pressure and damages the rider.
- Mounts progress from scramble to coiling to neck-bite; timed bites apply through the host adapter.
- Escape/release clears reciprocal mount and rider records and can launch/stun the rider.

Added tests for tail-hook geometry and host-side idempotence, live rider anchoring, movement restraint, phase progression, timed bite damage, turning/thrash escape and wall-scrape release.

Latest verified GitHub workflow: run 50928319821, commit bc865f7a267f55e90a2c144febc3e8a4490dacea. Syntax check passed; npm test passed 148/148; npm run bench passed.

Remaining integration limits: grapple start is AI-triggered only from qualifying predation contacts; there is no player-controlled attack input in this ecology build. Mutual-roll and jaw-latch state transitions are extracted and host-linked but do not yet have equivalent live physics/timing. Edge scraping is a bounded-world interaction, not a general terrain-obstacle solver. No Moto g57 browser smoke test or device performance profile has been performed. This branch remains undeployed.

### Live special attacks: venom and pounce (2026-12-22)

Added `combat/special-attacks.js` as a renderer-free special-attack selector and toxin lifecycle. It is connected to the live centipede-on-centipede predation contact path:

- Venom-capable attackers can trigger a validated close-range venom bite. The host applies bounded immediate damage and stores a capped toxin effect on the target. Toxin damage advances on simulation ticks and expires by remaining duration.
- Pounce-capable attackers can trigger a close-range pounce impact. The host validates range and attack direction, then applies bounded forward momentum to the attacker and knockback/stun metadata to the target.
- Special attack cooldowns are tracked on the live organism. Command IDs are stable for a given tick/attacker/target/move, and the host adapter rejects stale, distant, misdirected, unsupported or duplicate commands.
- The ordinary predation strike remains the baseline hit. Special attacks are additional trait-gated effects, not a replacement for ordinary damage. Existing tail-hook validation remains separate.

Added `tests/combat-special-attacks.test.mjs` for venom application, range/direction rejection, toxin expiry, pounce momentum and command idempotence.

Latest workflow [50930954887](https://github.com/gemquota/boids/actions/runs/50930954887) passed `node --check app.js`, the full `npm test` suite, and `npm run bench`.

Limitations: special attacks only trigger when the inherited trait object contains a positive `venom` or `pounce` value; this stage does not add those genes to the mutation/selection schema or expose player controls. The pounce stun is currently host state metadata and has not yet been wired into the Core movement integrator. There is no dedicated toxin/pounce rendering, no terrain-aware vault or seismic pulse yet, and no Moto g57 browser test. This remains an undeployed development branch.

### Heritable special attacks and movement integration (2026-12-22)

Follow-up to the live venom/pounce contact path:

- Added `venom` and `pounce` to the heritable trait schema with bounded [0, 2] values. Fresh founders start at zero; offspring can acquire these traits through the existing mutation path, while inheritance preserves parental values and clamps them to the supported range.
- Added venom and pounce to the population trait summary so their emergence can be inspected rather than remaining invisible state.
- Wired `combatStun` into the core movement speed integrator. Stun now scales the actual speed ceiling and decays by simulation dt; it is no longer only a metadata field.
- Kept lethal special-hit bookkeeping in the predation lifecycle. The host adapter applies damage and records the attacker but does not pre-mark the target dead, allowing the existing death, kill and carcass accounting path to run.
- Added tests for trait inheritance/bounds, real movement slowdown and stun decay, and lethal special-hit death ownership.

Latest test run: [50932948250](https://github.com/gemquota/boids/actions/runs/50932948250). Syntax check and full `npm test` passed; benchmark was still running when this audit note was written.

Limitations: founders have zero venom/pounce by default, so the capabilities must emerge through offspring mutation or be supplied in a saved/edited trait set. The current AI only attempts these attacks at close contact. Pounce is not a long-range leap yet; no vault, seismic pulse, or targeted sweep has been integrated. No player attack controls, combat VFX, Moto g57 validation or deployment.


### Segment sweeps, autotomy and vaulting (2026-12-22)

The renderer-free combat path now includes segment-addressed body sweeps and a bounded aerial vault:

- combat/body-sweep.js selects the nearest articulated body segment and emits a directional sweep command. The host recomputes impact geometry, segment index/count, reach and strike direction before applying damage.
- Segment damage accumulates independently. Repeated damage to a posterior tail segment can trigger severCentipedeTail; detached tissue becomes a normal world.meatChunks item and the existing regrowth state is created.
- combat/vault.js creates bounded vault commands and resolves radial landing impacts. The host validates launch direction, speed, vertical impulse and travel distance. Core simulation advances vertical position/velocity, follows a deterministic horizontal vault trajectory, lands on the ground plane and applies knockback, stagger and bounded damage to nearby organisms.
- Pounce-capable centipedes with a visible centipede target can autonomously initiate a vault before contact. This is AI-triggered, not a player ability.
- Vault cooldowns decay on simulation time. Landing effects are consumed once.

Latest verified workflow: https://github.com/gemquota/boids/actions/runs/50933992086, commit 77005cea3dd6086933631ce4fa298b9b25b285e6. node --check app.js, npm test (164/164) and npm run bench passed.

Limits: the vault currently follows a bounded 2D horizontal path with a vertical arc over a flat ground plane. It does not yet test arbitrary terrain geometry or general obstacle clearance, and landing impacts are radial rather than a full body-segment collision response. There is no player attack/vault UI, no combat animation/VFX integration, no Moto g57 browser smoke test and no deployment. Vercel continues to report its build-rate limit independently of the passing GitHub Actions workflow.


### Vault landing vertical-contact validation (2026-12-22)

The landing-impact resolver now checks vertical separation as well as horizontal radius. A target is affected only when its vertical gap from the landing organism is within the sum of their collision radii (with a small positive minimum). This prevents a grounded landing pulse from damaging an organism that is clearly airborne above the contact envelope. Affected-result records include the measured vertical gap for diagnostics.

Added regression tests for both rejected high-altitude targets and valid vertically overlapping targets. This is a bounded vertical-contact approximation, not a full 3D collision solver.

Terrain limitation remains explicit: the environment exposes normalized ecological elevation, not a calibrated physical terrain-height surface. Vault arcs therefore still use a flat ground plane; no fabricated elevation-to-world-height conversion was introduced. Arbitrary terrain clearance, ledge traversal and segment-level landing collision remain outstanding. No browser or Moto g57 verification, and no deployment.


### Articulated vault landing contacts (2026-12-22)

Vault landings now retain the bounded radial impulse for nearby organisms while also resolving one validated segment-addressed impact against the nearest eligible centipede body. The existing segment-sweep command and host adapter perform the segment selection, geometry validation, accumulated segment damage and tail-autotomy threshold handling. The landing resolver shares a persistent per-world combat host state so command IDs remain deduplicated across retries. Non-centipede targets continue to receive only the radial landing effect.

This is not a full 3D body collision solver: the segment hit is selected in the 2D articulated body projection after the target passes the vertical contact envelope. Arbitrary terrain height and obstacle clearance remain unsupported. Regression coverage verifies that a landing contact records damage on a real articulated segment. No Moto g57/browser verification or deployment.


## Terrain-aware vault landing

- Vault landing now samples the active habitat surface through an injected sampler. The current environment exposes water and moisture as ecological surface properties, not calibrated world-space elevation or collision geometry; no height conversion is invented.
- Water landings apply a bounded 0.55 impact multiplier; damp land applies a small moisture-scaled reduction. Dry ground retains full impact. The landing result records the sampled surface and multiplier for inspection.
- The browser runtime passes its existing habitat sampler into Core movement. This is a surface-response integration, not obstacle clearance or 3D terrain traversal; those remain blocked on a physical terrain-height/obstacle representation.

### Terrain-grounded limb rendering (2026-12-24)

The field renderer now draws each visible centipede leg from its sampled hip → knee → foot chain. Planted and swing legs receive distinct visual treatment; malformed targets are filtered before drawing. When valid grounded targets are present, the old procedural leg strokes are suppressed to avoid double-rendering. Antennae, eyes and forcipules remain on the existing anatomy renderer.

Changes:
- organisms/centipede-locomotion.js: added validated render-segment extraction and Canvas2D drawing for grounded limbs.
- organisms/centipede-anatomy.js: added a drawLegs switch so the grounded renderer can replace, rather than overlay, procedural legs.
- app.js: uses grounded leg rendering in the live field view, retaining procedural fallback.
- tests/centipede-anatomy-locomotion-senses.test.mjs: verifies grounded render geometry, terrain material/height retention and malformed-target rejection.

Commit sequence ends at 17c7cfd8d55fb06cb8d93dacab78977589b5205b. GitHub Actions run 51405799577 was queued at the time of this note. The Pages workflow was cancelled by subsequent rapid pushes; no deployment was made. Browser visual inspection and Moto g57 frame-time validation remain outstanding.


### Player clinch contests and escape controls (2026-12-24)

The player controller now reconstructs the active grapple state from the live Boids host fields and exposes the existing Centi clinch mechanics:

- **Mutual roll:** starts reciprocal roll state for both organisms, with a shared leverage contest.
- **Jaw latch:** starts a reciprocal jaw-latch state with the same contested leverage model.
- **Wrench:** advances the player's leverage in either contest. The host adapter persists leverage back to both organisms; it no longer resets to the initial value on the next input.
- **Throw/reverse:** resolves a completed clinch using the existing leverage thresholds. A successful reversal clears the old roll/latch links before applying the new back-mount command.
- **Struggle/escape:** a mounted victim can apply struggle damage and release the rider through the host command adapter.
- Clinch damage is scaled to Boids' normalized health range rather than applying the standalone arena's larger raw damage units directly.

The Combat panel now exposes mutual roll, jaw latch, struggle/escape, wrench and throw/reverse alongside the previous actions. Tests cover reciprocal state, leverage persistence, decisive jaw-latch reversal, mounted escape and bounded health loss.

**Remaining combat work:** autonomous grapple-state progression and full rendered clinch animations still need to be tied together; player target lock remains nearest-opponent rather than a manual selectable lock; the standalone arena round flow, HUD and full mobile smoke test remain separate tasks. No Moto g57 browser verification or deployment is claimed.


### Player combat controls connected to the live field (2026-12-24)

The first player-facing combat loop is now connected to the same Boids field and organism roster rather than a separate mock arena:

- `combat/player-controller.js` wraps the renderer-free combat state machine and sends versioned commands through the Boids host adapter. It does not mutate target health directly.
- The host adapter now applies `attack-start`, `parry-start` and `dash` commands. Primary attacks create a live attack state, validate melee reach/facing, calculate bounded damage against armour, record the nearest articulated hit location and append a positioned combat event.
- Successful parries cancel an incoming autonomous predation strike, stun the attacker and open a timed riposte follow-up. Dash invulnerability causes contact strikes to miss while the defensive window is active.
- Defensive timers advance on the shared simulation clock for all organisms. Stunned attackers lose movement authority through the normal behaviour-control path.
- The Combat panel now exposes a take-control action, a mobile directional pad, attack/parry/dash controls and a release action. The controlled organism gets a distinct ring and a nearest-opponent target line. Field reset releases control.
- Player commands receive stable per-world IDs and pass through the host adapter's duplicate-command protection.

Regression coverage was added for player attack damage and hit-location recording, parry/dash state application, movement-intent normalization, defensive timer progression, successful riposte unlock, parry cancellation and dash evasion.

**Boundary:** this is the first playable input slice, not full Centi parity. Player movement is four-directional steering; target selection is nearest-centipede rather than manual lock-on. Mutual-roll/jaw-latch controls, mounted struggle/escape, tail-hook aiming, autotomy trigger controls, full arena round flow and rendered clinch animation timing remain incomplete. AI grappling/special attacks remain on their existing paths. No Moto g57 browser smoke test has been performed. GitHub CI and Pages deployment are being checked separately; a green test run is not a device verification or a deployment.


### Clinch-control verification checkpoint (2026-12-24)

GitHub Actions run 51415199288 passed on commit 5c2f9912: syntax check, all 182 Node tests (182 passed, 0 failed), and benchmark. The subsequent branch-head changes are documentation-only. This verifies the current player clinch controller implementation at source/test level; it does not substitute for a browser session, mobile device test or successful Pages deployment.


## Autonomous clinch progression and visual state (2026-12-24)

- Back mounts now advance on the simulation clock: scramble progresses into coiling, then neck-bite; mounted gnaw damage is applied through the deduplicated host command adapter at a bounded cadence.
- Mount latch windows expire and release both reciprocal links rather than leaving a permanent mount.
- Mutual rolls and jaw latches carry bounded contest windows. If neither combatant resolves the contest manually, the initiator's deterministic resolution breaks or converts the clinch when the timer expires.
- The field renderer now draws distinct live overlays for back mounts, mutual rolls and jaw latches. These are derived from reciprocal host state, not a separate visual-only combat state.
- Added regression tests for autonomous mount progression/damage and clinch timeout cleanup.
- Verification: autonomous progression test workflow 51457776223 completed successfully. Latest renderer commit a4b83cc0 has its Pages build and baseline workflow queued; final deployment remains unverified until both complete.
- Remaining: add heading-driven mounted thrash and wall-scrape escape to the autonomous field loop; verify combat overlays and player input on the Moto g57; complete arena round flow/HUD and autonomous opponent tactics.


## Verification update (2026-12-24)

- Latest baseline workflow for commit 870e2a9c passed JavaScript syntax validation, all 185 Node tests, and the benchmark.
- The GitHub Pages build job also passed: all source-site checks, Boids 3 checks, assembly and artifact upload completed successfully.
- The separate Pages deploy job failed before starting a runner (no steps or runner logs were produced). The site is therefore not confirmed deployed; this is a deployment-platform/configuration blocker, not a Boids 3 build or test failure.
- Node benchmark on the latest tested revision: 2,000-agent core median 3.829 ms, p95 4.546 ms; 24 organisms × 64 segments advanced-body median 1.877 ms, p95 2.146 ms. These are Node baselines, not Moto g57 browser measurements.


## Autonomous tactics, target lock and arena rounds (2026-12-24)

- Autonomous combatants now choose among back-mount, mutual-roll and jaw-latch attempts from their aggression, carnivory, attack, defence, speed and manoeuvrability profile. A shared per-organism cooldown prevents repeated clinch spam; player-controlled attackers do not surrender their input to autonomous grappling.
- Player combat supports an explicit opponent lock. A locked target outside the action's range produces a clear out-of-range result instead of silently switching to a nearer organism. The Combat panel exposes a short nearby-opponent lock list and a clear-lock action.
- Added a deterministic arena round lifecycle: choose two living centipedes, pursue the opponent, track round time, resolve knockouts/timeouts, score wins/losses/draws, and select the next living opponent after a knockout. The mobile Combat panel exposes start/restart and next-round controls with a live clock and score.
- Fixed duplicate mount progression in the integrated app: the live predation system owns mount movement/phase updates; the player controller only runs its standalone mount fallback when the live-grapple system has not already ticked.
- Regression coverage added for AI roll/jaw style selection, explicit target lock/range semantics, and arena round start, resolution, scoring and opponent rotation.
- Verification for this slice is running; previous baseline had 190/191 passing before the target-range assertion was corrected. No deployment or phone verification is claimed yet.


## Autonomous AI clinch response and final verification (2026-12-24)

- AI-controlled participants now actively wrench mutual-roll and jaw-latch leverage on a bounded decision cadence. Player-controlled participants are excluded from autonomous input; the opponent continues contesting the clinch.
- Non-player mounted victims now make periodic strength-based escape attempts. Defence and manoeuvrability improve shake progress, while the mount attacker receives bounded struggle damage.
- Target lock is rendered in-world with a cyan tether and ring, in addition to the explicit Combat-panel target selector.
- Arena rounds use the existing field organisms rather than creating a disconnected duplicate arena simulation. The opponent receives an explicit pursuit target; round time, knockout/timeout outcome and W/L/D persist in world state.
- Latest baseline workflow for commit d06bfdd6 and its workflow-only successor 59cccb61 passed syntax validation, all 193 Node tests and the benchmark. The latest measured 2,000-agent core median was 4.653 ms (Node runtime, not Moto g57 browser performance).
- Latest GitHub Pages build for 59cccb61 passed all v2, Boids 3 and fusion-preview tests, assembled the site and uploaded the Pages artifact. The separate deploy job still fails before runner assignment: runner_id=0, no steps and no job logs. The attempt to combine deploy into the build job also failed before runner assignment, so the workflow was restored to the standard separate deploy job. Pages concurrency now queues rather than cancelling in-flight deployments.
- Vercel's existing branch preview is READY but stale at e080e930. A new deployment for the latest commit was not created because the Vercel deployment API returned its 100-deployments-per-day limit (retry window 24 hours). Do not present the old preview as current.
- Remaining blockers: allow the boids3 branch to deploy through the repository's github-pages environment (the environment/runner restriction is not inspectable through the connected GitHub API), then verify the deployed /v3/ site and smoke-test on the Moto g57. Do not merge into main or v2 to bypass this restriction.


## Tactical opponent AI and defensive reactions (2026-12-24)

- Added `combat/arena-ai.js`, a renderer-free deterministic steering policy for the arena opponent. It closes distance, transitions into a bounded orbit at engagement range, periodically changes orbit direction, and creates space when critically injured with a weak defensive build.
- Integrated the steering policy into the live field behaviour callback. The opponent remains one of the real world organisms; no duplicate arena actor or second simulation loop is created.
- Autonomous defensive reactions now require visible threat awareness. Defence and manoeuvrability influence parry/dash selection, reactions have cooldowns, and player-controlled fighters are excluded. The defensive hash is deterministic and does not consume the ecosystem random stream.
- Added tests for pursuit, orbit, retreat, deterministic side changes and invalid targets, plus AI parry/dash and player-input ownership.
- Latest baseline for commit eaaa2911 passed syntax validation, all 201 Node tests (201 passed, 0 failed) and the benchmark. Node benchmark medians included 0.755 ms core, 1.788 ms for the advanced-body case and 4.666 ms for the 2,000-agent core workload; these are Node measurements, not phone-browser performance.
- The Pages build job passed all v2, Boids 3 and fusion-preview tests, assembled the site and uploaded the artifact. The separate deploy job again failed before runner assignment with no steps/logs. No deployment or Moto g57 smoke test is claimed.
