# Boids 3 / Centi combat integration

Pass 5 connects the portable Centi combat systems to Boids 3's live centipede organisms. Combat state remains owned by the simulation; the combat package emits validated commands and does not take over the renderer or movement integrator.

## Runtime ownership

- `combat/engine.js` owns player attack windows, combo progression, cooldowns, charge, parry and dash intent.
- `combat/player-controller.js` maps player actions to validated commands, stores per-organism action state, advances buffered actions and resolves clinch input.
- `combat/adapter-contract.js` defines the versioned `centi-combat/1` command boundary.
- `combat/host-adapter.js` validates commands against current live organisms, rejects stale/invalid actions, deduplicates command IDs and mutates authoritative host state.
- `organisms/predation.js` owns contact strikes, AI defence, toxin progression, autonomous clinches, carcass accounting and final death attribution.
- `core/simulation.js` owns movement, stun response, vault trajectories and landing integration.
- `combat/autotomy.js` owns posterior segment removal and energy/health-limited regrowth.

## Player combat

The Combat panel supports:
- Four-way held movement and explicit opponent target lock.
- Three-stage fang slash, twin rend and seismic crusher chain.
- Hold-to-charge attacks, with a bounded charge multiplier.
- Hit-confirmed combo/adrenaline progression. Misses, parries and dodges do not count as confirmed hits.
- Parry windows, target-specific parry validation and empowered ripostes.
- Dash impulse and temporary invulnerability.
- Directional vault/jump with ballistic vertical motion and a terrain-sensitive landing impact.
- Venom and pounce specials, including bounded toxin duration, stun and knockback.
- Back mounts, reciprocal rider/victim state, coiling, neck-bite phases, struggle, turning-based thrash and wall-scrape escapes.
- Mutual rolls and jaw latches with leverage contests, AI wrenching and bounded throw/reversal/break resolution.
- Posterior tail hooks and segment sweeps with host-side revalidation.

## Physical and ecological consequences

- Strikes and special attacks update health, injury, momentum and hit location.
- Segment sweeps accumulate damage against the struck articulated segment. Sufficient posterior damage can trigger autotomy.
- Tail removal creates a detached segment-chunk resource in the existing meat/decomposition ecology.
- Regrowth is gradual and limited by energy, health and inherited segment-growth traits.
- Venom ticks on the simulation clock, contributes injury and expires at its bounded duration.
- Vaults use the existing movement integrator for horizontal travel and vertical arc; landing impacts apply terrain-scaled damage, knockback and stun.
- Lethal combat commands set a pending-death marker. The movement integrator freezes the organism, then predation finalizes death, kill attribution and carcass lifecycle. Combat cannot silently bypass population accounting.

## Arena and feedback

Arena rounds select a player and opponent, track a clock and win/loss/draw history, and drive deterministic opponent pursuit. The field renderer exposes target locks, attack arcs, segment wounds, toxin status, parry prompts, opponent telegraphs, grapple links, hit flashes, detached chunks and airborne shadows.

The Combat panel reports live health, injury, damaged segments, parries, dodges, cooldowns, toxin load, vault state, autotomy/regrowth and recent combat events. Hold the primary attack control to charge; other actions are discrete taps.

## Validation

Automated coverage includes command validation and idempotency, stale-target rejection, attack/parry/dodge resolution, target-specific defence, hit-confirmed combos, buffered attacks, grapple reciprocity and escape, mount phases, autotomy/regrowth, segment damage, special attacks, toxins, vault physics, landing impacts and host death accounting.

The baseline workflow also runs the Boids 3 benchmark suite. Desktop/CI timings do not establish Moto g57 frame performance; device profiling remains part of final hardening.
