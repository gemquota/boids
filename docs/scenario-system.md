# Scenario system

Scenarios are versioned, deterministic starting configurations. They are deliberately distinct from simulation saves: a scenario describes how to construct a world, while a save captures an exact runtime state.

## Schema v1

- `metadata`: stable id, name, description, tags, seed and schema version.
- `simulation`: time controls, enabled systems, fusion topology allowlist and mechanic options.
- `world`: dimensions, terrain, arbitrary polygon landmasses and tide parameters.
- `population`: fully overridable centipede records, plants and extensible entities.
- `observation`: camera, selection, telemetry and stop conditions.

Entity records preserve arbitrary additional gene, morphology and neural-network fields. Validation checks required structural invariants without stripping extension fields.

## Fusion suite

`createFusionScenarioSuite(seed)` creates six deterministic scenarios: 1A, 1B, 2C, 4C, 7C individually and a mixed-architecture scenario. Individual cohorts are prefilled with mature, healthy, energy-rich compatible centipedes in compact worlds.

## Persistence and interchange

`exportScenario` and `importScenario` provide validated JSON interchange. `createScenarioStore()` provides an IndexedDB record store with list/get/save/remove operations. Runtime saves should use a separate record kind and schema so snapshots are never confused with templates.

## Current integration boundary

This module establishes the schema, presets, validation and persistence API. The next integration step is to instantiate these descriptors through the game's canonical organism/world factories and route the normal simulation loop through enabled-system switches. Do not bypass the production fusion implementations with a parallel test-only simulation.
