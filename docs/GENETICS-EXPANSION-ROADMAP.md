# Centipede genetics expansion

## Fixed developmental contract

The genetics system may alter growth timing and visible phenotype, but it must not silently rewrite the lifecycle schedule or exceed the stage ceilings.

The simulated day is 7,200 ticks (six real minutes at 20 ticks/sec). Lifecycle boundaries are:

| Stage | Real clock age | Tick interval | Segment interval | Maximum body scale |
|---|---:|---:|---:|---:|
| Hatchling | 0–3 min | 0–3,599 | 1–8 | 1.0x |
| Juvenile | 3–12 min | 3,600–14,399 | 8–16 | 1.5x |
| Subadult | 12–30 min | 14,400–35,999 | 16–32 | 2.25x |
| Adult | 30–60 min | 36,000–71,999 | 32–48 | 3.375x |
| Greater | 60–120 min | 72,000–143,999 | 48–64 | 5.0625x |
| Elder | 120–240 min | 144,000–287,999 | 64–128 | 7.59375x |
| Ancient | 240–480 min growth window | 288,000–575,999 growth interval | 128–768 (maximum-length gene) | 15.1875x |

Hatchlings grow from half the reference body scale to 1x. Juvenile through Elder each add 50% relative to the preceding stage maximum. Ancient doubles its size at entry over its 240-minute growth window. Reaching the Ancient size or segment ceiling does not itself kill the organism.

## Gene constraints

- Ancient physical segment ceiling is 768 when `maximumLength` reaches 3. The maximum-length gene raises the stage-specific ceiling; `segmentCount`, `bodyLength`, `segmentGrowth`, `growthEfficiency`, `maturationRate`, `developmentalFlexibility` and `regionalGrowth` independently shape realised segment production. Segment width/size remains independent.

- `segmentGrowth`, `segmentCount`, `growthEfficiency` and `maturationRate` may reshape when growth occurs within a stage.
- The lifecycle boundaries and stage maxima remain fixed for every genotype.
- Segment growth is clamped to the current stage's interval and cannot exceed the absolute 768-segment Ancient ceiling.
- `bodyLength`, `bodyWidth`, `bodyHeight`, `segmentSize`, `segmentSpacing`, `segmentUniformity`, `headSize`, `tailLength`, `exoskeletonThickness` and `armourCoverage` alter measurable phenotype geometry or rendered morphology.
- Existing `TRAIT_KEYS` indices are append-only. Never insert or reorder legacy traits because regulatory chromosome targets use their stable positions.
- Gene expression must remain deterministic for a fixed genome, context and random stream. Rendering reads phenotype state and must not mutate it.

## Expansion passes

1. Stable gene identities, categories, ranges, visibility and legacy mappings. (Registry foundation.)
2. Gene-state validation, inheritance compatibility and chromosome-safe adapters.
3. Body-proportion and segment architecture genes. (Initial subset active in Pass 6.)
4. Appendage and locomotion morphology genes. (Current pass activates leg count, thickness, curvature and spacing.)
5. Combat, armour, attack and defence morphology genes.
6. Lifecycle-aware growth and visible morphology expression. (Current integration slice.)
7. Sensory anatomy and antenna/eye variation. (Pass 7 activates antenna thickness, eye count and eye size.)
8. Surface appearance: pigments, patterns, texture, iridescence and bioluminescence. (Current pass activates pigment, striping, spotting, countershading, iridescence, fluorescence and glow rendering.)
9. Physiology, metabolic allocation, growth costs and regeneration.
10. Reproductive morphology, dimorphism, egg and brood traits.
11. Environmental tolerance and seasonal phenotype expression.
12. Feeding specialisation, jaws, venom and digestive morphology.
13. Neural, learning, memory and behavioural gene expression.
14. Regulatory networks, epistasis, synergies and opposing-trait interactions.
15. Lineage telemetry, controlled selection experiments and save/replay validation.

This list is a staged implementation sequence, not a claim that every listed gene is already active. A gene is active only when it affects the live phenotype or a live mechanic and has tests for its effect.

## Pass 7 active gene set

- Locomotion: `legCount`, `legThickness`, `legCurvature`, `legSpacing`.
- Sensory anatomy: `antennaThickness`, `eyeCount`, `eyeSize`.
- Leg count changes the number of paired appendages per trunk segment (one or two pairs per side).
- Eye count changes paired eye structures; eye size and antenna thickness alter rendered geometry.
- These are inherited traits and are clamped by their registry ranges. Existing locomotion timing and stage ceilings are unchanged.

## Pass 9 active length and physiology loci

- `maximumLength` raises the physical segment ceiling to 768 for maximum-length Ancients.
- Segment-count expression is modified by `segmentCount`, `bodyLength`, `segmentGrowth`, `growthEfficiency`, `maturationRate`, `developmentalFlexibility` and `regionalGrowth`.
- Physiology loci include `metabolicEfficiency`, `maintenanceEfficiency`, `locomotorEfficiency`, `repairEfficiency`, `regenerationRate`, `regenerationCapacity`, `energyReserve` and `reproductiveInvestment`.

## Pass 8 active appearance gene set

- Pigment: `pigmentSaturation`, `pigmentLightness`, `pigmentContrast`.
- Pattern architecture: `patternComplexity`, `stripeDensity`, `spotDensity`, `countershading`.
- Optical effects: `iridescence`, `fluorescence`, `bioluminescence`.
- Ecological coloration modifiers: `warningColour`, `camouflage`, `seasonalColourShift`.
- Appearance values are inherited, expressed into the phenotype and rendered over every body segment and the head, including sprite-backed anatomy.
- Pattern placement is deterministic for a given organism segment index and does not consume simulation randomness.
- The current camouflage and seasonal-shift genes affect visible coloration only. They do not yet perform habitat-matched camouflage or time-varying seasonal regulation. Bioluminescence/fluorescence are currently visual effects; their metabolic costs are reserved for the physiology pass.
