import { QuboProblem, normalizeUpperTriangular } from './qubo';

export type DomainKind = 'maxcut' | 'cardinality' | 'ising' | 'custom';

export interface GraphNodePos {
  x: number;
  y: number;
}

export interface PartyEdge {
  u: number;
  v: number;
  weight: number;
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
  /** Hourly server operating costs (positive numbers to minimize) */
  baseLinearWeights?: number[];
  buildProblem: (penalty?: number) => QuboProblem;
}

export function buildMaxCutQubo(
  id: string,
  title: string,
  labels: string[],
  edges: PartyEdge[]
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
  linearCosts: number[],
  k: number,
  penalty: number
): QuboProblem {
  const n = labels.length;
  const Q = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  // Objective: sum_i c_i * x_i + P * (sum_i x_i - k)^2
  // P * (sum x_i - k)^2 = P * (sum x_i + 2 sum_{i<j} x_i x_j - 2k sum x_i + k^2)
  for (let i = 0; i < n; i++) {
    Q[i][i] = linearCosts[i] + penalty * (1 - 2 * k);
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

export const DEFAULT_PARTY_EDGES: PartyEdge[] = [
  { u: 0, v: 1, weight: 2 },
  { u: 0, v: 2, weight: 1 },
  { u: 1, v: 3, weight: 2 },
  { u: 2, v: 3, weight: 2 },
  { u: 2, v: 4, weight: 1 },
  { u: 3, v: 4, weight: 2 },
];

export const DEFAULT_SERVER_COSTS = [2, 3, 5, 4];

export const PRESETS: PresetConfig[] = [
  {
    id: 'party-maxcut',
    chapter: '01 · Max-Cut',
    title: 'Separating Rivals',
    subtitle: 'Assign 5 guests to Table 0 or Table 1 to separate as many rival pairs as possible.',
    domain: 'maxcut',
    defaultBits: [0, 0, 1, 0, 1],
    nodePositions: [
      { x: 135, y: 68 },
      { x: 295, y: 68 },
      { x: 85, y: 192 },
      { x: 225, y: 162 },
      { x: 335, y: 215 },
    ],
    buildProblem: () =>
      buildMaxCutQubo(
        'party-maxcut',
        'Separating Rivals (Max-Cut)',
        ['Alice', 'Bob', 'Cleo', 'Devon', 'Eli'],
        DEFAULT_PARTY_EDGES
      ),
  },
  {
    id: 'server-cardinality',
    chapter: '02 · Constraints',
    title: 'Minimum-Cost Server Allocation',
    subtitle:
      'Four servers cost $2, $3, $5, and $4/hr to run. Keep exactly k = 2 online at minimum total cost.',
    domain: 'cardinality',
    defaultBits: [1, 0, 1, 0],
    targetK: 2,
    defaultPenalty: 4,
    baseLinearWeights: DEFAULT_SERVER_COSTS,
    buildProblem: (penalty = 4) =>
      buildCardinalityQubo(
        'server-cardinality',
        'Minimum-Cost Server Allocation',
        ['Server 1', 'Server 2', 'Server 3', 'Server 4'],
        DEFAULT_SERVER_COSTS,
        2,
        penalty
      ),
  },
  {
    id: 'frustrated-ising',
    chapter: '03 · Ising Spins',
    title: 'Frustrated Spin Triangle',
    subtitle:
      'Map binary 0/1 decisions to physical qubit spins ±1 and observe geometric frustration.',
    domain: 'ising',
    defaultBits: [0, 1, 0, 1],
    nodePositions: [
      { x: 145, y: 68 },
      { x: 85, y: 192 },
      { x: 210, y: 192 },
      { x: 325, y: 132 },
    ],
    buildProblem: () => ({
      id: 'frustrated-ising',
      title: 'Frustrated Spin Triangle',
      n: 4,
      labels: ['s₁', 's₂', 's₃', 's₄'],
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
