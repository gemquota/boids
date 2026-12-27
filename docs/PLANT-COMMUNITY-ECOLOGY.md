# Boids 3 plant community ecology

Pass 4 adds a spatially bounded plant community to the main simulation. It extends the existing heritable nodal plant-growth system rather than replacing it.

## Plant guilds

The 13 registered guilds are:

| Guild | Ecological form |
|---|---|
| lantern-canopy | Tall, shade-forming broadleaf tree |
| star-cypress | Tiered evergreen conifer |
| thornbriar | Defensive thorn shrub |
| nectarbulb | Fruiting and pollinator-attracting bush |
| venomfern | Shade-tolerant defended understory fern |
| tide-reed | Freshwater semi-aquatic plant |
| salt-mangrove | Salt-tolerant coastal aquatic plant |
| sporecap-fungus | Saprotrophic fruiting fungus |
| shelf-mycelium | Decomposer and mycelial network |
| dune-cactus | Drought-adapted succulent |
| frost-pine | Cold-adapted conifer |
| marsh-orchid | Wetland flowering herb |
| savanna-fan | Drought-tolerant fan plant |

Each plant retains a chromosome, regulatory genes, modular growth nodes, age, energy, health, fruit and dispersal state. Guild-specific node glyphs distinguish the main structural forms in the field renderer.

## Community processes

- **Canopy competition:** neighbouring plants contribute bounded shade and competition pressure through a spatial grid.
- **Root competition and uptake:** plants withdraw nutrients from their local soil cell into a reserve that is subsequently available to growth.
- **Parasitism:** plants with sufficiently expressed parasitism traits can transfer a small, bounded amount of energy from nearby hosts.
- **Symbiosis:** plants with compatible symbiosis traits exchange small root nutrient reserves.
- **Pollination:** nearby organisms with frugivory or pollination traits visit attractive, nectar-producing plants. Successful visits can set fruit on terminal growth nodes.
- **Herbivory and defence:** feeding consumes nodal or fruit resources. Thorns can injure and repel grazers; toxins add toxin load; ripe fruit can reward frugivory and carry seeds.
- **Animal seed dispersal:** ingested seeds are transported before being deposited into a dormant seed bank.
- **Germination:** seeds wait through a configurable dormancy period and require suitable moisture, light and habitat. Tide reeds require freshwater, salt mangroves require saline coastal water, and terrestrial guilds require land.
- **Vegetative reproduction and spores:** clonal buds and spores retain the parent genome and establish only in matching habitat niches.
- **Decomposition:** dead or expired plant biomass returns detritus, humus and nutrients to non-aquatic soil cells.
- **Field feedback:** canopy shade, detritus and nutrient changes feed back into plant growth and habitat fields.

## Controls and observability

The Settings panel exposes competition, parasitism, symbiosis, pollination, seed-bank capacity, seed dormancy and decomposition yield. The Flora panel reports all guild populations, trait means, root reserves, pollination, seed dispersal, spores and dormant seeds.

The simulation uses bounded spatial grids and a capped seed bank. The npm benchmark includes a plant-community scenario with 700 plants, 1,200 organisms and 20 growth nodes per plant. Node benchmarks are not substitutes for browser profiling on the Moto g57.
