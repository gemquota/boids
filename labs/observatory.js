// Read-only analysis of serialisable world and habitat snapshots.
export function summarize(world, habitat) {
  const all = world?.agents || [], living = all.filter(x => !x.dead), n = living.length;
  const plants = habitat?.plants || [];
  const mean = key => n ? living.reduce((sum, agent) => sum + (Number(agent[key]) || 0), 0) / n : 0;
  const guildCounts = {};
  for (const plant of plants) guildCounts[plant.guild || "unclassified"] = (guildCounts[plant.guild || "unclassified"] || 0) + 1;
  const grapples = living.filter(a => a.combatMount || a.combatRiding || a.combatJawLatch || a.combatRoll || a.grappledBy || a.grappling).length;
  const combat = world?.combat || {};
  return {
    population: n, corpses: all.length - n, births: world?.births || 0, deaths: world?.deaths || 0,
    meanEnergy: mean("energy"), meanAge: mean("age"), plants: plants.length, tick: Math.floor(world?.tick || 0),
    meanSpeed: n ? living.reduce((sum, a) => sum + Math.hypot(a.vx || 0, a.vy || 0), 0) / n : 0,
    meanHealth: mean("health"), injured: living.filter(x => (x.injury || 0) > .05).length,
    predation: world?.totalPredation || 0, kills: world?.totalKills || combat.kills || 0,
    plantSpores: habitat?.spores?.length || 0, dormantSeeds: habitat?.seedBank?.length || 0,
    plantNodes: plants.reduce((sum, plant) => sum + (plant.nodes?.length || 0), 0), guildCounts,
    activeGrapples: grapples, pendingCombatDeaths: living.filter(a => a.pendingCombatDeath).length,
    combatHits: combat.hits || 0, combatKills: combat.kills || 0,
    scenario: world?.scenario ? { ...world.scenario } : null
  };
}
