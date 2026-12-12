# BOIDS Activity Visualization Catalogue

The activity HUD is a read-only, tick-driven overlay anchored at the centipede head. It is drawn after the body so the social glyph and status indicators remain visible. The HUD is not a hitbox and does not modify physics or organism state.

## Head-centred radial grammar

- **Implied outer circumference:** cyan V-shaped chevrons show movement direction and intensity. The circumference itself is not drawn.
- **Shared sensory circumference:** short violet marks sit slightly inward from the movement chevrons. Their opacity reflects available sensory confidence.
- **Intent ring:** a green progress arc fills when the current action exposes a numeric progress value. Otherwise it breathes/pulses while the action is active.
- **Social glyph:** one solid pulsing symbol at the head origin. Speech bubble = socializing/huddling; heart = mating; plus = fusion.
- All radial marks use one origin and camera-zoom compensation. No activity gets its own displaced circle.

## Context-sensitive radial condition arcs

Condition indicators are compact arc segments inside the shared head-centred radial HUD. The old rectangular bars and outlines are removed.

- Energy: yellow upper arc appears as reserve falls below the comfortable range.
- Development: a smaller violet upper-left arc shows progress through the current display-only age band.
- Hunger pressure: orange left arc appears only when elevated.
- Thirst: blue right arc appears only when elevated.
- Health: red lower arc appears only when health is below full.
- Mood: a smaller pink lower-right arc appears only when the valence estimate meaningfully departs from neutral.

Each arc uses a faint track and a coloured value segment. Its opacity and length communicate state without labels, boxes or separate panels. Healthy/neutral conditions stay visually quiet; overlapping low-priority indicators are suppressed by their thresholds. These arcs share the intent circle's centre and never extend into a second dashboard around the organism.

The age bands and fallback hunger/mood calculations are presentation proxies, not new authoritative simulation variables. They must not affect reproduction, growth, lifespan, metabolism, behaviour or saves. If independent hunger and mood state are added to the simulation later, the renderer will automatically prefer those fields.

## Activity catalogue

The canonical 26-entry catalogue remains the event vocabulary for current and future producers:

| ID | Label | Group | Data source / status |
|---|---|---|---|
| `feeding` | Feeding | Behaviour | `activity`, `feedProgress` / live |
| `drinking` | Drinking | Behaviour | `activity`, `thirst` / live |
| `huddling` | Socializing | Social | `activity` / live |
| `hunting` | Hunting | Behaviour | Predatory target state / catalogued |
| `mating` | Mating | Reproduction | Reproduction pair state / live when active |
| `nesting` | Nesting | Reproduction | `nesting` / catalogued |
| `fleeing` | Fleeing | Behaviour | Threat response / catalogued |
| `exploring` | Exploring | Behaviour | Exploration state / catalogued |
| `probing` | Sensory probing | Senses | Active probe state / catalogued |
| `defending` | Defending | Behaviour | Defensive posture / catalogued |
| `fusing` | Fusion | Fusion | Fusion transition / catalogued |
| `resting` | Resting | Behaviour | Low-activity state / catalogued |
| `injury` | Injury | Physiology | `injury`, `health` / derived |
| `low-energy` | Low energy | Physiology | `energy` / derived |
| `thirst` | Thirst | Physiology | `thirst` / derived |
| `thermal-stress` | Heat stress | Physiology | `thermalStress` / derived |
| `cold-stress` | Cold stress | Physiology | `coldStress` / derived |
| `locomotion` | Locomotion | Movement | `vx`, `vy` / derived |
| `collision` | Collision | Interaction | `impactFlash` / live |
| `terrain-contact` | Terrain contact | Interaction | Foot / terrain contact event / catalogued |
| `plant-contact` | Plant contact | Interaction | Plant collision event / catalogued |
| `organism-contact` | Organism contact | Interaction | Body collision event / catalogued |
| `vibration` | Substrate vibration | Senses | Vibration memory / catalogued |
| `chemical-trail` | Chemical trail | Senses | Pheromone gradient / catalogued |
| `reproduction` | Reproduction | Reproduction | Birth / reproductive event / catalogued |
| `death` | Death | Physiology | `dead` / derived |

## Runtime and performance contract

- `deriveActivitySignals(agent)` reads current state and known event channels; unknown IDs are ignored.
- `drawActivityVisualization(ctx, agent, tick, { scale })` draws in world coordinates, with zoom-compensated HUD dimensions.
- Persistent producers may publish `agent.activityVisuals = [{ id, strength, progress? }]`.
- Transient producers may publish `agent.visualEvents = [{ id, strength, tick }]`; these decay over 18 simulation ticks.
- Rendering must remain read-only and tick-driven. Never use wall-clock time or mutate action state.
- Keep the HUD compact, cull with organism camera bounds, and profile on the Adreno 710 target.
- Catalogue entries without authoritative event producers remain documented only; do not present them as live behaviours.
