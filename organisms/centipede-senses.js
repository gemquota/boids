// Paired antennal sampling: tactile contact plus a short-lived chemical gradient.
// The sampler is deterministic for a given world snapshot and does not mutate targets.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function sampleCentipedeAntennae(agent, targets = [], { range = 28, dt = 1, memoryDecay = 0.94 } = {}) {
  if (!agent || agent.dead) return [0, 0, 0, 0];
  const heading = Math.atan2(agent.vy || 0, agent.vx || 1);
  const antennaLength = clamp(Number(agent.traits?.antennaLength ?? 1), 0.5, 2);
  const reach = range * antennaLength;
  const contacts = [-1, 1].map(side => {
    const bearing = heading + side * 0.48;
    const dx = Math.cos(bearing), dy = Math.sin(bearing);
    let strongest = 0;
    for (const target of targets) {
      if (!target || target.id === agent.id || target.dead) continue;
      let ox = target.x - agent.x, oy = target.y - agent.y;
      const distance = Math.hypot(ox, oy);
      if (distance > reach || distance < 0.001) continue;
      const forward = ox * dx + oy * dy;
      const lateral = Math.abs(ox * dy - oy * dx);
      const targetRadius = Math.max(1, Number(target.radius ?? 3));
      if (forward > 0 && lateral <= targetRadius + reach * 0.12) {
        strongest = Math.max(strongest, (1 - distance / reach) * (target.kind === "plant" ? 0.85 : 1));
      }
    }
    return clamp(strongest, 0, 1);
  });

  let chemicalX = 0, chemicalY = 0, chemicalWeight = 0;
  for (const target of targets) {
    if (target?.kind !== "plant" || target.dead) continue;
    const dx = target.x - agent.x, dy = target.y - agent.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1 || distance > reach * 5) continue;
    const strength = (Number(target.traits?.leafSize ?? 1) + 0.25) / (distance * distance + 24);
    chemicalX += dx / distance * strength;
    chemicalY += dy / distance * strength;
    chemicalWeight += strength;
  }
  const old = agent.chemicalMemory || { x: 0, y: 0 };
  const decay = Math.pow(clamp(memoryDecay, 0, 1), Math.max(0, dt));
  const nextX = old.x * decay + chemicalX;
  const nextY = old.y * decay + chemicalY;
  agent.chemicalMemory = { x: nextX, y: nextY };
  const magnitude = Math.hypot(nextX, nextY) || 1;
  const normalizer = Math.max(0.0001, chemicalWeight + Math.hypot(old.x, old.y) * decay);
  agent.antennaInputs = [
    contacts[0], contacts[1],
    clamp(nextX / normalizer * 4, -1, 1),
    clamp(nextY / normalizer * 4, -1, 1)
  ];
  return agent.antennaInputs;
}
