import { QuboProblem, normalizeUpperTriangular } from './qubo';

export type DomainKind = 'maxcut' | 'cardinality' | 'ising' | 'custom';

export interface GraphNodePos {
  x: number;
  y: number;
}

export interface PresetConfig {
  id: string;
  chapter: string;
  title: string;
  subtitle: string;
  domain: DomainKind;
  defaultBits: number[];
  targetK?: number;
  defaultPenalty?: number;
  nodePositions?: GraphNodePos[];
  /** Item costs/rewards before penalty is added (used for cardinality demo) */
  baseLinearWeights?: number[];
  buildProblem: (penalty?: number) => QuboProblem;
}

export function buildMaxCutQubo(
  id: string,
  title: string,
  labels: string[],
  edges: Array<{ u: number; v: number; weight: number }>
): QuboProblem {
  const n = labels.length;
  const Q = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  // Minimize -sum w_ij (x_i - x_j)^2 = sum w_ij (-x_i - x_j + 2 x_i x_j)
  for (const { u, v, weight } of edges) {
    const a = Math.min(u, v);
    const b = Math.max(u, v);
    Q[a][a] -= weight;
    Q[b][b] -= weight;
    Q[a][b] += 2 * weight;
  }

  return {
    id,
    title,
    n,
    labels,
    Q: normalizeUpperTriangular(Q),
    offset: 0,
  };
}

export function buildCardinalityQubo(
  id: string,
  title: string,
  labels: string[],
  linearValues: number[],
  k: number,
  penalty: number
): QuboProblem {
  const n = labels.length;
  const Q = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  // Objective: sum_i linearValues[i] * x_i + P * (sum_i x_i - k)^2
  // P * (sum x_i - k)^2 = P * (sum x_i + 2 sum_{i<j} x_i x_j - 2k sum x_i + k^2)
  for (let i = 0; i < n; i++) {
    Q[i][i] = linearValues[i] + penalty * (1 - 2 * k);
    for (let j = i + 1; j < n; j++) {
      Q[i][j] = 2 * penalty;
    }
  }

  return {
    id,
    title,
    n,
    labels,
    Q,
    offset: penalty * k * k,
    isFeasible: (bits) => bits.reduce((s, b) => s + b, 0) === k,
  };
}

export const PARTY_EDGES: Array<{ u: number; v: number; weight: number }> = [
  { u: 0, v: 1, weight: 2 },
  { u: 0, v: 2, weight: 1 },
  { u: 1, v: 3, weight: 2 },
  { u: 2, v: 3, weight: 2 },
  { u: 2, v: 4, weight: 1 },
  { u: 3, v: 4, weight: 2 },
];

export const PRESETS: PresetConfig[] = [
  {
    id: 'party-maxcut',
    chapter: 'Pairs & Conflicts',
    title: 'Party Seating (Max-Cut)',
    subtitle:
      'Split 5 guests into Table 0 and Table 1 so that rivals sit at opposite tables.',
    domain: 'maxcut',
    defaultBits: [0, 0, 1, 0, 1],
    nodePositions: [
      { x: 140, y: 70 },
      { x: 300, y: 70 },
      { x: 95, y: 205 },
      { x: 235, y: 175 },
      { x: 335, y: 230 },
    ],
    buildProblem: () =>
      buildMaxCutQubo(
        'party-maxcut',
        'Party Seating (Max-Cut)',
        ['Alice', 'Bob', 'Cleo', 'Devon', 'Eli'],
        PARTY_EDGES
      ),
  },
  {
    id: 'server-cardinality',
    chapter: 'Constraints & Penalties',
    title: 'Pick Exactly 2 Servers',
    subtitle:
      'Each server yields a reward (negative cost), but we must run exactly k = 2 servers using a penalty P.',
    domain: 'cardinality',
    defaultBits: [1, 1, 1, 0],
    targetK: 2,
    defaultPenalty: 4,
    baseLinearWeights: [-2, -3, -5, -4],
    buildProblem: (penalty = 3) =>
      buildCardinalityQubo(
        'server-cardinality',
        'Pick Exactly 2 Servers',
        ['Node A (-2)', 'Node B (-3)', 'Node C (-5)', 'Node D (-4)'],
        [-2, -3, -5, -4],
        2,
        penalty
      ),
  },
  {
    id: 'frustrated-ising',
    chapter: 'Bits to Spins',
    title: 'Frustrated Spin Triangle',
    subtitle:
      'Three mutually anti-aligned spins cannot all satisfy every bond simultaneously — classic frustration.',
    domain: 'ising',
    defaultBits: [0, 1, 0, 1],
    nodePositions: [
      { x: 150, y: 70 },
      { x: 95, y: 205 },
      { x: 215, y: 205 },
      { x: 325, y: 140 },
    ],
    buildProblem: () => ({
      id: 'frustrated-ising',
      title: 'Frustrated Spin Triangle',
      n: 4,
      labels: ['Spin 1', 'Spin 2', 'Spin 3', 'Spin 4'],
      // Triangle (0,1), (1,2), (0,2) wants anti-alignment; edge (2,3) wants alignment
      Q: normalizeUpperTriangular([
        [-2, 4, 4, 0],
        [0, -2, 4, 0],
        [0, 0, 0, -4],
        [0, 0, 0, -2],
      ]),
      offset: 0,
    }),
  },
];
