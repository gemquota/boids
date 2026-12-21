// Shared contact records and impulse solver for organism/environment interactions.
// The solver is deliberately independent of rendering and organism data structures.
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

export const CONTACT_MATERIALS = Object.freeze({
  chitin: Object.freeze({ restitution: 0.28, friction: 0.32, compliance: 0.04 }),
  softTissue: Object.freeze({ restitution: 0.08, friction: 0.62, compliance: 0.24 }),
  plantStem: Object.freeze({ restitution: 0.12, friction: 0.58, compliance: 0.32 }),
  foliage: Object.freeze({ restitution: 0.04, friction: 0.38, compliance: 0.82 }),
  eggShell: Object.freeze({ restitution: 0.06, friction: 0.44, compliance: 0.18 }),
  parasiteGrip: Object.freeze({ restitution: 0.02, friction: 0.9, compliance: 0.08 }),
  soil: Object.freeze({ restitution: 0.03, friction: 0.76, compliance: 0.58 }),
  rock: Object.freeze({ restitution: 0.16, friction: 0.84, compliance: 0.02 })
});

export function combineContactMaterials(materialA = "chitin", materialB = "chitin") {
  const a = typeof materialA === "string" ? CONTACT_MATERIALS[materialA] : materialA;
  const b = typeof materialB === "string" ? CONTACT_MATERIALS[materialB] : materialB;
  const left = a || CONTACT_MATERIALS.chitin;
  const right = b || CONTACT_MATERIALS.chitin;
  return {
    restitution: Math.sqrt(clamp(left.restitution ?? 0.1, 0, 1) * clamp(right.restitution ?? 0.1, 0, 1)),
    friction: Math.sqrt(clamp(left.friction ?? 0.4, 0, 2) * clamp(right.friction ?? 0.4, 0, 2)),
    compliance: Math.max(clamp(left.compliance ?? 0, 0, 1), clamp(right.compliance ?? 0, 0, 1))
  };
}

export function createContactRecord({
  bodyA = null, bodyB = null, point = { x: 0, y: 0 },
  normal = { x: 1, y: 0 }, penetration = 0,
  relativeVelocity = { x: 0, y: 0 }, tick = 0,
  materialA = "chitin", materialB = "chitin"
} = {}) {
  const length = Math.hypot(normal.x || 0, normal.y || 0) || 1;
  return {
    bodyA, bodyB,
    point: { x: Number(point.x) || 0, y: Number(point.y) || 0 },
    normal: { x: (normal.x || 0) / length, y: (normal.y || 0) / length },
    penetration: Math.max(0, Number(penetration) || 0),
    relativeVelocity: { x: Number(relativeVelocity.x) || 0, y: Number(relativeVelocity.y) || 0 },
    tick: Number(tick) || 0,
    materialA, materialB,
    normalImpulse: 0,
    tangentImpulse: 0,
    impulse: { x: 0, y: 0 }
  };
}

/**
 * Solve a 2D contact impulse. Relative velocity is B minus A at the contact
 * point; lever arms and inverse inertias account for angular response.
 * Penetration bias is bounded and optional so callers can retain their own
 * positional correction policy.
 */
export function solveContactImpulse(contact, {
  relativeVelocity = contact?.relativeVelocity || { x: 0, y: 0 },
  leverA = { x: 0, y: 0 }, leverB = { x: 0, y: 0 },
  inverseMassA = 1, inverseMassB = 1,
  inverseInertiaA = 0, inverseInertiaB = 0,
  restitution, friction, penetrationBias = 0
} = {}) {
  if (!contact?.normal) return { normalImpulse: 0, tangentImpulse: 0, impulse: { x: 0, y: 0 }, relativeNormalVelocity: 0, relativeTangentVelocity: 0 };

  const material = combineContactMaterials(contact.materialA, contact.materialB);
  const e = clamp(restitution ?? material.restitution, 0, 1);
  const mu = clamp(friction ?? material.friction, 0, 2);
  const nx = contact.normal.x, ny = contact.normal.y;
  const tx = -ny, ty = nx;
  const invA = Math.max(0, Number(inverseMassA) || 0);
  const invB = Math.max(0, Number(inverseMassB) || 0);
  const invIA = Math.max(0, Number(inverseInertiaA) || 0);
  const invIB = Math.max(0, Number(inverseInertiaB) || 0);
  const rnA = leverA.x * ny - leverA.y * nx;
  const rnB = leverB.x * ny - leverB.y * nx;
  const normalMass = invA + invB + rnA * rnA * invIA + rnB * rnB * invIB;
  const vn = (relativeVelocity.x || 0) * nx + (relativeVelocity.y || 0) * ny;
  const bias = clamp(penetrationBias, 0, 4);
  const closingVelocity = bias > 0 ? Math.min(vn, -bias) : Math.min(vn, 0);
  const jn = normalMass > 1e-8 ? Math.max(0, -(1 + e) * closingVelocity / normalMass) : 0;

  const rtA = leverA.x * ty - leverA.y * tx;
  const rtB = leverB.x * ty - leverB.y * tx;
  const tangentMass = invA + invB + rtA * rtA * invIA + rtB * rtB * invIB;
  const vt = (relativeVelocity.x || 0) * tx + (relativeVelocity.y || 0) * ty;
  const jtRaw = tangentMass > 1e-8 ? -vt / tangentMass : 0;
  const jt = jn > 0 ? clamp(jtRaw, -jn * mu, jn * mu) : 0;
  const impulse = { x: nx * jn + tx * jt, y: ny * jn + ty * jt };

  contact.normalImpulse = jn;
  contact.tangentImpulse = jt;
  contact.impulse = impulse;
  contact.relativeNormalVelocity = vn;
  contact.relativeTangentVelocity = vt;
  contact.materialResponse = material;
  return { normalImpulse: jn, tangentImpulse: jt, impulse, relativeNormalVelocity: vn, relativeTangentVelocity: vt };
}
