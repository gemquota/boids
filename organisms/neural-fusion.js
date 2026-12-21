import { evaluateNetwork, validateNetworkGenome } from "./neural.js";

export const NEAT_FUSION_TYPES = Object.freeze([
  "1A-parallel", "1B-shared-trunk", "2C-hierarchical", "4C-serial", "7C-modular"
]);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const sigmoid = value => 1 / (1 + Math.exp(-clamp(value, -30, 30)));
const outputCount = genome => genome.nodes.filter(node => node.kind === "output").length;
const inputCount = genome => genome.nodes.filter(node => node.kind === "input").length;

function mergeSharedTrunk(a, b) {
  validateNetworkGenome(a);
  validateNetworkGenome(b);
  const nodes = new Map();
  for (const node of [...a.nodes, ...b.nodes]) {
    const existing = nodes.get(node.id);
    if (existing && existing.kind !== node.kind) {
      throw new TypeError("Shared-trunk fusion has conflicting node identities");
    }
    if (!existing) nodes.set(node.id, { ...node });
  }

  const genes = new Map();
  for (const connection of [...a.connections, ...b.connections]) {
    const existing = genes.get(connection.innovation);
    if (!existing) {
      genes.set(connection.innovation, { ...connection });
      continue;
    }
    if (existing.source !== connection.source || existing.destination !== connection.destination) {
      throw new TypeError("Shared-trunk fusion requires homologous innovation identities");
    }
    existing.weight = (existing.weight + connection.weight) * 0.5;
    existing.enabled = existing.enabled || connection.enabled;
  }

  const genome = {
    version: 1,
    nextNodeId: Math.max(a.nextNodeId ?? 0, b.nextNodeId ?? 0, ...[...nodes.keys()].map(id => id + 1)),
    nextInnovation: Math.max(a.nextInnovation, b.nextInnovation),
    nodes: [...nodes.values()],
    connections: [...genes.values()]
  };
  validateNetworkGenome(genome);
  return genome;
}

/**
 * Compose two variable-topology NEAT controllers without flattening them into
 * Boids2's incompatible fixed 4-4-2 weight arrays. The returned evaluator is
 * an adapter: parent genomes remain immutable and authoritative.
 */
export function buildNeatFusion(type, genomeA, genomeB) {
  if (!NEAT_FUSION_TYPES.includes(type)) throw new RangeError("Unknown NEAT fusion topology");
  validateNetworkGenome(genomeA);
  validateNetworkGenome(genomeB);
  const outputsA = outputCount(genomeA);
  const outputsB = outputCount(genomeB);
  if (outputsA < 2 || outputsB < 2) throw new TypeError("Fusion controllers require at least two outputs");

  if (type === "1B-shared-trunk") {
    const genome = mergeSharedTrunk(genomeA, genomeB);
    return Object.freeze({
      type, genome,
      evaluate(inputs) { return evaluateNetwork(genome, inputs); }
    });
  }

  const requiredInputs = type === "4C-serial" ? 2 : 3;
  if (inputCount(genomeA) < requiredInputs || inputCount(genomeB) < requiredInputs) {
    throw new TypeError("Fusion topology requires at least " + requiredInputs + " controller inputs");
  }

  return Object.freeze({
    type,
    parents: Object.freeze([genomeA, genomeB]),
    evaluate(inputs) {
      const a = evaluateNetwork(genomeA, inputs);
      if (type === "4C-serial") {
        const serialInputs = [...inputs];
        serialInputs[0] = a[0];
        serialInputs[1] = a[1];
        return evaluateNetwork(genomeB, serialInputs);
      }

      const b = evaluateNetwork(genomeB, inputs);
      const count = Math.min(a.length, b.length);
      const output = new Array(count);
      if (type === "1A-parallel") {
        for (let i = 0; i < count; i++) output[i] = (a[i] + b[i]) * 0.5;
      } else if (type === "2C-hierarchical") {
        const gate = (a[0] + 1) * 0.5;
        for (let i = 0; i < count; i++) output[i] = clamp(gate * b[i], -1, 1);
      } else {
        const gate = sigmoid((Number(inputs[2]) || 0) * 4);
        for (let i = 0; i < count; i++) output[i] = a[i] * gate + b[i] * (1 - gate);
      }
      return output;
    }
  });
}

export function evaluateNeatFusion(fusion, inputs) {
  if (!fusion || typeof fusion.evaluate !== "function") {
    throw new TypeError("A NEAT fusion controller is required");
  }
  return fusion.evaluate(inputs);
}
