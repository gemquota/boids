/**
 * Maps a world-space strike to the nearest articulated body segment.
 * Segment 0 is the head; increasing indices run toward the tail.
 */
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;

export function locateBodyImpact(agent, x, y) {
  const points = Array.isArray(agent?.bodySegments) ? agent.bodySegments : [];
  if (!points.length || !Number.isFinite(x) || !Number.isFinite(y)) {
    return { segmentIndex: null, segmentCount: points.length, region: "head", distance: Infinity };
  }
  let segmentIndex = 0, distanceSquared = Infinity;
  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    const dx = finite(point?.x) - x, dy = finite(point?.y) - y;
    const candidate = dx * dx + dy * dy;
    if (candidate < distanceSquared) { distanceSquared = candidate; segmentIndex = i; }
  }
  const segmentCount = points.length;
  const tailStart = Math.max(1, Math.ceil(segmentCount * 0.7));
  const region = segmentIndex === 0 ? "head" : segmentIndex >= tailStart ? "tail" : "trunk";
  return { segmentIndex, segmentCount, region, distance: Math.sqrt(distanceSquared) };
}

export function tailSeverCount({ segmentCount = 0, segmentIndex = null, damage = 0, threshold = 0.1 } = {}) {
  const count = Math.max(0, Math.floor(finite(segmentCount)));
  if (count <= 1 || segmentIndex == null || segmentIndex < Math.max(1, Math.ceil(count * 0.7)) ||
      !Number.isFinite(damage) || damage < threshold) return 0;
  return Math.min(count - 1, Math.max(1, Math.floor(damage * count * 1.1)));
}
