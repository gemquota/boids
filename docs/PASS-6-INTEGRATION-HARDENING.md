# Boids 3 Pass 6: Scenario Lab, Observatory and Integration

## Canonical topology set
- **1A Parallel lanes:** independent lanes for contact and migration experiments.
- **1B Shared trunk:** converging branches and shared-resource interaction.
- **2C Hierarchical:** nested radial tiers around a hub.
- **4C Serial chain:** ordered propagation and bottleneck experiments.
- **7C Modular:** semi-independent clusters and cross-module interaction.

The five IDs are fixed and covered by automated tests. A sequential all-five sweep applies one topology at a time to the current live state. It is not a statistical replicate. For publishable comparisons, export separate seeded snapshots and run independent replicates.

## State safety
Applying a topology repositions living organisms and plants inside world bounds, clears stale movement/activity intents, and records scenario ID, tick and counts. It preserves IDs, dead organisms, genomes, energy, health, plant node structure and global settings. Unknown topology IDs are rejected without mutation.

## Observatory acceptance
The Observatory is a read-only projection. It should expose population, life-cycle totals, plant guild coverage, plant node count, seed/spore banks, combat injuries/kills, active grapples, environment means, scenario metadata, FPS and history trends. Displayed values must be computed from current runtime state; do not fabricate absent telemetry.

## Integration acceptance
- Scenario controls invoke the topology adapter and visibly change positions.
- All 13 plant guilds remain available through the plant genetics registry and are counted from live habitat state.
- Combat and ecology continue to advance after topology changes.
- Camera remains clamped to the world; pan and pinch remain available.
- Navigation buttons share equal widths on mobile.
- The standalone Plant Laboratory remains reachable from the Scenario Lab.

## Final hardening gates
1. `node --check app.js`
2. `npm test`
3. `npm run bench`
4. GitHub Pages build/deploy success for the exact branch head.
5. Browser smoke test: startup, all tabs, topology application, Plant Lab link, pause/resume, reset, export, camera gestures and combat panel.
6. Moto g57: cold start, sustained 60-second runtime, 32/64/120-agent load, combat plus plant community active, touch navigation, no page overflow, no crash, and recorded median/p95 frame time.

CI cannot certify browser rendering or physical-device performance. Those gates remain open until their evidence is recorded.

## Combat scenario matrix (implemented)
- **16 duos:** requires 32 living centipedes; assigns 16 independent reciprocal opponent targets. Each match has its own clock, knockout/timeout result and score. Insufficient rosters are rejected without partial mutation.
- **Ancient duel:** configures exactly two living centipedes at 240 segments each, sets the ancient life-stage marker and assigns reciprocal AI targets. The segment count is intentionally conservative within the documented ancient range; it is not the 480-segment maximum.
- AI pursuit now honours per-organism arena targets, allowing each duo to pursue its own opponent rather than converging on one global arena rival.
- Scenario topology changes clear active duo targets and cancel the tournament state.
- Automated tests cover 16-pair allocation, all-pair AI pursuit, knockout completion, insufficient rosters, ancient segment caps and invalid fighter selection.

## Final status distinction
The latest CI run is the source acceptance gate. GitHub Pages deployment must be checked against the exact final branch head. Physical Moto g57 acceptance remains a manual device gate and must not be marked passed from Node benchmarks.
