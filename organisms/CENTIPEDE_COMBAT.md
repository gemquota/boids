# Centipede combat and locomotion extension

Status: **opt-in foundation implemented; not yet enabled in the live simulation loop**.

## Modules

- `centipede-combat.js`: deterministic, renderer-free combat move timing, melee hit validation, armour mitigation, segment damage/sever events and parry windows.
- `centipede-locomotion.js`: terrain-sampled foot targets with world-anchored stance, swing interpolation, terrain normals, traction and material metadata.
- `centipede-combat-adapter.js`: per-organism combat/foot state kept outside the host organism. It returns updated target snapshots; it does not mutate Boids organism objects.

## Minimal integration

```js
import { createCentipedeCombatAdapter } from './centipede-combat-adapter.js';

const combat = createCentipedeCombatAdapter();
combat.beginMove(attacker, 'bite', simulationTick);
const feet = combat.groundFeet(organism, simulationTick, terrain.sample);
const hit = combat.tryHit(attacker, target, simulationTick, { segmentIndex: 3, allowSever: false });
// Host validates and commits hit.damage.target; renderer consumes feet.
```

The adapter is deliberately opt-in. It must not silently replace the current movement, collision, or organism lifecycle systems. Severing is disabled unless the host explicitly enables it and supplies a valid non-head segment index.

## Porting the Centi fight engine

This is the first extracted combat kernel, not a line-for-line port of every mechanic in the standalone Centi arena. Next extraction work should cover grapple/back-mount state, projectile attacks, combo branches, and deterministic ragdoll/sever effects, with parity scenarios against the fight harness.

## Parametric visualisation

The current Boids `main` branch has a four-stage 1,549-entry segment artwork tree and procedural body/morphology utilities. The separate 2,400-parametric visualisation system has not been found in this branch. Keep this integration on descriptor interfaces until its actual schema is available; do not fabricate a coupling.