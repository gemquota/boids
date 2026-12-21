// Paired antennal sampling and a bounded reflex layer kept separate from evolved neural inputs.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
export function sampleCentipedeAntennae(agent, targets = [], { range = 28, dt = 1, memoryDecay = 0.94 } = {}) {
  if (!agent || agent.dead) return [0, 0, 0, 0];
  const heading = Math.atan2(agent.vy || 0, agent.vx || 1), reach = range * clamp(Number(agent.traits?.antennaLength ?? 1), 0.5, 2);
  const contacts = [-1, 1].map(side => {
    const bearing = heading + side * 0.48, dx = Math.cos(bearing), dy = Math.sin(bearing); let strongest = 0;
    for (const target of targets) {
      if (!target || target.id === agent.id || target.dead) continue;
      const ox = target.x - agent.x, oy = target.y - agent.y, distance = Math.hypot(ox, oy);
      if (distance > reach || distance < 0.001) continue;
      if (ox * dx + oy * dy > 0 && Math.abs(ox * dy - oy * dx) <= Math.max(1, Number(target.radius ?? 3)) + reach * 0.12)
        strongest = Math.max(strongest, (1 - distance / reach) * (target.kind === "plant" ? 0.85 : 1));
    }
    return clamp(strongest, 0, 1);
  });
  let chemicalX = 0, chemicalY = 0, chemicalWeight = 0;
  for (const target of targets) {
    if (target?.kind !== "plant" || target.dead) continue;
    const dx = target.x - agent.x, dy = target.y - agent.y, distance = Math.hypot(dx, dy);
    if (distance < 1 || distance > reach * 5) continue;
    const strength = (Number(target.traits?.leafSize ?? 1) + 0.25) / (distance * distance + 24);
    chemicalX += dx / distance * strength; chemicalY += dy / distance * strength; chemicalWeight += strength;
  }
  const old = agent.chemicalMemory || { x: 0, y: 0 }, decay = Math.pow(clamp(memoryDecay, 0, 1), Math.max(0, dt));
  const nextX = old.x * decay + chemicalX, nextY = old.y * decay + chemicalY;
  agent.chemicalMemory = { x: nextX, y: nextY };
  const normalizer = Math.max(0.0001, chemicalWeight + Math.hypot(old.x, old.y) * decay);
  agent.antennaInputs = [contacts[0], contacts[1], clamp(nextX / normalizer * 4, -1, 1), clamp(nextY / normalizer * 4, -1, 1)];
  return agent.antennaInputs;
}
export function centipedeAntennaReflex(agent) {
  const [left = 0, right = 0, chemicalX = 0, chemicalY = 0] = agent?.antennaInputs || [];
  const heading = Math.atan2(agent?.vy || 0, agent?.vx || 1), forwardX = Math.cos(heading), forwardY = Math.sin(heading);
  const chemicalTurn = forwardX * chemicalY - forwardY * chemicalX;
  const turn = clamp((left - right) * 0.16 + clamp(chemicalTurn, -1, 1) * Math.min(0.12, Math.hypot(chemicalX, chemicalY) * 0.12), -0.22, 0.22);
  return { turn, thrustScale: 1 - Math.min(0.28, clamp(left + right, 0, 2) * 0.14) };
}
