# BOIDS Activity Visualization Catalogue

The activity circles are a compact visual language around each organism. They are overlays, not hitboxes and not physics. They read authoritative organism state and never modify it. All animation is driven by the simulation tick so replay and pause remain deterministic.

## Circle grammar

- **Inner ring:** current activity or immediate event.
- **Middle ring:** physiological condition.
- **Outer ring:** transient interaction, sensory or locomotion cue.
- **Progress arc:** bounded progress such as feeding or resource depletion.
- **Pulse / wavefront:** short-lived event such as impact or contact.
- **Dashed / partial orbit:** exploratory, predictive or social state.
- **Colour:** category identity, not severity. Severity is conveyed by arc length, opacity and pulse amplitude.
- **Concentric ordering:** stable priority order, so indicators do not jump around when state changes.

## Complete catalogue

| ID | Label | Group | Shape / visual language | Data source | Status |
|---|---|---|---|---|---|
| `feeding` | Feeding | Behaviour | Green progress ring and bite pulse | `activity`, `feedProgress`, `feedPulse` | Live |
| `drinking` | Drinking | Behaviour | Cyan paired pulse arcs | `activity`, `thirst` | Live |
| `huddling` | Huddling | Social | Violet shared halo | `activity` | Live |
| `hunting` | Hunting | Behaviour | Amber target orbit | Predatory target state | Catalogued; awaits producer |
| `mating` | Mating | Reproduction | Pink paired orbit | Reproduction pair state | Catalogued; awaits producer |
| `nesting` | Nesting | Reproduction | Gold concentric nest rings | `nesting` | Derived when set |
| `fleeing` | Fleeing | Behaviour | Red outward pulse | Threat response | Catalogued; awaits producer |
| `exploring` | Exploring | Behaviour | Teal dashed orbit | Exploration state | Catalogued; awaits producer |
| `probing` | Sensory probing | Senses | Blue antenna arcs | Active probe state | Catalogued; awaits producer |
| `defending` | Defending | Behaviour | Coral shield ring | Defensive posture | Catalogued; awaits producer |
| `fusing` | Fusion | Fusion | Lavender converging rings | Fusion transition | Catalogued; awaits producer |
| `resting` | Resting | Behaviour | Slow breathing halo | Low-activity state | Catalogued; awaits producer |
| `injury` | Injury | Physiology | Broken red ring | `injury`, `health` | Derived |
| `low-energy` | Low energy | Physiology | Depleting amber arc | `energy` | Derived |
| `thirst` | Thirst | Physiology | Cyan droplet / depletion ring | `thirst` | Derived |
| `thermal-stress` | Heat stress | Physiology | Orange heat arc | `thermalStress` | Derived |
| `cold-stress` | Cold stress | Physiology | Ice-blue arc | `coldStress` | Derived |
| `locomotion` | Locomotion | Movement | Directional velocity vector | `vx`, `vy` | Derived |
| `collision` | Collision | Interaction | Expanding pale impact wave | `impactFlash` | Live |
| `terrain-contact` | Terrain contact | Interaction | Ground-contact arc | Foot / terrain contact event | Catalogued; awaits producer |
| `plant-contact` | Plant contact | Interaction | Green bending ripple | Plant collision event | Catalogued; awaits producer |
| `organism-contact` | Organism contact | Interaction | Amber contact pulse | Body collision event | Catalogued; awaits producer |
| `vibration` | Substrate vibration | Senses | Violet wavefront | Vibration memory | Catalogued; awaits producer |
| `chemical-trail` | Chemical trail | Senses | Green gradient orbit | Pheromone gradient | Catalogued; awaits producer |
| `reproduction` | Reproduction | Reproduction | Pink paired pulse | Birth / reproductive event | Catalogued; awaits producer |
| `death` | Death | Physiology | Fading grey ring | `dead` | Derived |

## Runtime integration contract

- `ACTIVITY_VISUAL_CATALOG` is the canonical ID, label, category, colour, shape, source and status registry.
- `deriveActivitySignals(agent)` maps currently available authoritative fields to visual signals.
- `drawActivityVisualization(ctx, agent, tick)` renders the signals in world space.
- New systems can publish `agent.activityVisuals = [{ id, strength, progress? }]` for persistent state indicators.
- Transient events can publish `agent.visualEvents = [{ id, strength, tick }]`; they decay over 18 simulation ticks.
- Event producers must use canonical IDs. Unknown IDs are ignored.
- The renderer is read-only. It must not update physics, health, energy, activity state or event age.
- No `performance.now()` or wall-clock animation: tick-based visuals stay deterministic.
- The renderer currently consumes live feeding, drinking, huddling, injury, energy, thirst, thermal stress, locomotion, impact and death data. The other catalogue entries define the visual contract but must not be presented as active simulation behaviours until their event producers exist.

## Display and performance rules

- Only render signals that are active; do not draw empty placeholder rings.
- Use a fixed maximum number of rings per organism and stable ordering.
- Cull with the same camera bounds as organism rendering.
- Avoid per-frame allocations in the hot path where possible; move catalogue lookups to static maps if profiling shows measurable cost.
- Keep the base body silhouette readable. Circles are thin overlays, not opaque status badges.
- Dense-world mode should allow the activity overlay to be disabled or reduced to primary activity + impact only.
- Validate legibility at mobile scale and at the Adreno 710 target frame budget.
