import { createCombatCommand } from "./adapter-contract.js";
import { locateBodyImpact, tailSeverCount } from "./hit-location.js";

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;

/**
 * Build a tail-hook command from a real contact point. This does not mutate
 * either organism; the host revalidates the hit before applying autotomy.
 */
export function createTailHookCommand({
  attacker, target, damage, tick = 0, reach, threshold = 0.1
} = {}) {
  if (!attacker || !target || attacker.dead || target.dead ||
      !Number.isFinite(attacker.x) || !Number.isFinite(attacker.y) ||
      target.kind !== "centipede" || !Number.isFinite(damage)) return null;
  const impact = locateBodyImpact(target, finite(attacker.x), finite(attacker.y));
  const count = Math.min(Math.max(1, Math.floor(target.segments || 1)), impact.segmentCount);
  const segments = tailSeverCount({
    segmentCount: count, segmentIndex: impact.segmentIndex, damage, threshold
  });
  const maxReach = Number.isFinite(reach) ? Math.max(0, reach) :
    Math.max(2, finite(attacker.radius, 3) + finite(target.radius, 3) * 0.72);
  if (!segments || impact.region !== "tail" || impact.distance > maxReach) return null;
  const command = createCombatCommand("tail-hook", attacker.id, target.id, {
    damage, threshold, segmentIndex: impact.segmentIndex,
    segmentCount: count, impactX: finite(attacker.x), impactY: finite(attacker.y),
    reach: maxReach, segments, cause: "tail-hook"
  });
  command.id = `tail-hook:${Math.floor(finite(tick))}:${attacker.id}:${target.id}:${impact.segmentIndex}`;
  return command;
}
