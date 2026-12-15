export interface QuboProblem {
  id: string;
  title: string;
  n: number;
  labels: string[];
  /** Upper-triangular matrix Q where E(x) = offset + sum_i Q[i][i] x_i + sum_{i<j} Q[i][j] x_i x_j */
  Q: number[][];
  offset: number;
  /** Optional feasibility check for constrained optimization problems */
  isFeasible?: (bits: number[]) => boolean;
}

export interface QuboEvaluation {
  bits: number[];
  bitstring: string;
  energy: number;
  linearPart: number;
  quadraticPart: number;
  offset: number;
  feasible: boolean;
}

export interface SpectrumEntry {
  index: number;
  bits: number[];
  bitstring: string;
  energy: number;
  feasible: boolean;
  isGroundState: boolean;
  hammingWeight: number;
}

export interface QuboSpectrum {
  entries: SpectrumEntry[];
  sortedEntries: SpectrumEntry[];
  minEnergy: number;
  maxEnergy: number;
  groundStates: SpectrumEntry[];
  feasibleGroundStates: SpectrumEntry[];
}

export interface IsingModel {
  n: number;
  labels: string[];
  /** Local magnetic fields h_i for s_i in {+1, -1} */
  h: number[];
  /** Couplings J_ij (upper triangular, i < j) */
  J: number[][];
  offset: number;
}

export interface AnnealingStep {
  step: number;
  temperature: number;
  bits: number[];
  energy: number;
  accepted: boolean;
  flippedVar: number;
  bestEnergy: number;
  bestBits: number[];
}

export interface QaoaResult {
  probabilities: number[];
  expectedEnergy: number;
  groundStateProb: number;
  feasibleOptimalProb: number;
  mostLikelyBitstring: string;
  mostLikelyProb: number;
}

export interface QaoaLandscapePoint {
  gamma: number;
  beta: number;
  expectedEnergy: number;
  groundStateProb: number;
}

export interface QaoaLandscape {
  gammaValues: number[];
  betaValues: number[];
  grid: QaoaLandscapePoint[][];
  minExpectedEnergy: number;
  maxExpectedEnergy: number;
  bestGamma: number;
  bestBeta: number;
  maxGroundProb: number;
  bestProbGamma: number;
  bestProbBeta: number;
}

/**
 * Convert an integer mask [0 .. 2^n - 1] into MSB-first bit array [x_0, ..., x_{n-1}].
 */
export function indexToBits(index: number, n: number): number[] {
  const bits = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    bits[i] = (index >> (n - 1 - i)) & 1;
  }
  return bits;
}

export function bitsToIndex(bits: number[]): number {
  let idx = 0;
  for (let i = 0; i < bits.length; i++) {
    idx = (idx << 1) | (bits[i] & 1);
  }
  return idx;
}

export function bitsToString(bits: number[]): string {
  return bits.map((b) => (b ? '1' : '0')).join('');
}

/**
 * Normalize any Q matrix into upper-triangular form by folding Q[j][i] into Q[i][j] for i < j.
 */
export function normalizeUpperTriangular(Q: number[][]): number[][] {
  const n = Q.length;
  const out = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    out[i][i] = Q[i][i] ?? 0;
    for (let j = i + 1; j < n; j++) {
      out[i][j] = (Q[i][j] ?? 0) + (Q[j][i] ?? 0);
    }
  }
  return out;
}

export function evaluateQubo(problem: QuboProblem, bits: number[]): QuboEvaluation {
  const { n, Q, offset, isFeasible } = problem;
  let linearPart = 0;
  let quadraticPart = 0;

  for (let i = 0; i < n; i++) {
    if (bits[i]) {
      linearPart += Q[i][i];
      for (let j = i + 1; j < n; j++) {
        if (bits[j]) {
          quadraticPart += Q[i][j];
        }
      }
    }
  }

  const energy = roundClean(offset + linearPart + quadraticPart);
  return {
    bits: [...bits],
    bitstring: bitsToString(bits),
    energy,
    linearPart: roundClean(linearPart),
    quadraticPart: roundClean(quadraticPart),
    offset: roundClean(offset),
    feasible: isFeasible ? isFeasible(bits) : true,
  };
}

export function computeEnergySpectrum(problem: QuboProblem): QuboSpectrum {
  const totalStates = 1 << problem.n;
  const entries: SpectrumEntry[] = new Array(totalStates);
  let minEnergy = Infinity;
  let maxEnergy = -Infinity;

  for (let idx = 0; idx < totalStates; idx++) {
    const bits = indexToBits(idx, problem.n);
    const ev = evaluateQubo(problem, bits);
    if (ev.energy < minEnergy) minEnergy = ev.energy;
    if (ev.energy > maxEnergy) maxEnergy = ev.energy;

    entries[idx] = {
      index: idx,
      bits,
      bitstring: ev.bitstring,
      energy: ev.energy,
      feasible: ev.feasible,
      isGroundState: false,
      hammingWeight: bits.reduce((acc, b) => acc + b, 0),
    };
  }

  const eps = 1e-7;
  const groundStates: SpectrumEntry[] = [];
  for (const entry of entries) {
    if (Math.abs(entry.energy - minEnergy) <= eps) {
      entry.isGroundState = true;
      groundStates.push(entry);
    }
  }

  const feasibleEntries = entries.filter((e) => e.feasible);
  const minFeasibleEnergy =
    feasibleEntries.length > 0
      ? Math.min(...feasibleEntries.map((e) => e.energy))
      : minEnergy;
  const feasibleGroundStates = feasibleEntries.filter(
    (e) => Math.abs(e.energy - minFeasibleEnergy) <= eps
  );

  const sortedEntries = [...entries].sort((a, b) => a.energy - b.energy || a.index - b.index);

  return {
    entries,
    sortedEntries,
    minEnergy,
    maxEnergy,
    groundStates,
    feasibleGroundStates,
  };
}

/**
 * Exact algebraic equivalence:
 * x_i = (1 - s_i) / 2, with x_i in {0,1} and s_i in {+1,-1}.
 * H_Ising(s) = offset + sum_i h_i s_i + sum_{i<j} J_{ij} s_i s_j
 */
export function quboToIsing(problem: QuboProblem): IsingModel {
  const { n, Q, offset, labels } = problem;
  const h = new Array<number>(n).fill(0);
  const J = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  let isingOffset = offset;

  for (let i = 0; i < n; i++) {
    const qii = Q[i][i];
    isingOffset += qii / 2;
    h[i] -= qii / 2;

    for (let j = i + 1; j < n; j++) {
      const qij = Q[i][j];
      isingOffset += qij / 4;
      h[i] -= qij / 4;
      h[j] -= qij / 4;
      J[i][j] = roundClean(qij / 4);
    }
  }

  return {
    n,
    labels: [...labels],
    h: h.map(roundClean),
    J,
    offset: roundClean(isingOffset),
  };
}

export function evaluateIsing(model: IsingModel, spins: number[]): number {
  let energy = model.offset;
  for (let i = 0; i < model.n; i++) {
    energy += model.h[i] * spins[i];
    for (let j = i + 1; j < model.n; j++) {
      energy += model.J[i][j] * spins[i] * spins[j];
    }
  }
  return roundClean(energy);
}

/**
 * Run deterministic-seedable or random Simulated Annealing over single-bit flips.
 */
export function runSimulatedAnnealing(
  problem: QuboProblem,
  options: {
    steps?: number;
    tStart?: number;
    tEnd?: number;
    initialBits?: number[];
  } = {}
): AnnealingStep[] {
  const steps = options.steps ?? 80;
  const tStart = options.tStart ?? 8.0;
  const tEnd = options.tEnd ?? 0.05;

  let currentBits = options.initialBits
    ? [...options.initialBits]
    : Array.from({ length: problem.n }, () => (Math.random() < 0.5 ? 0 : 1));
  let currentEnergy = evaluateQubo(problem, currentBits).energy;
  let bestBits = [...currentBits];
  let bestEnergy = currentEnergy;

  const history: AnnealingStep[] = [
    {
      step: 0,
      temperature: tStart,
      bits: [...currentBits],
      energy: currentEnergy,
      accepted: true,
      flippedVar: -1,
      bestEnergy,
      bestBits: [...bestBits],
    },
  ];

  const coolingRatio = Math.pow(tEnd / tStart, 1 / Math.max(1, steps));
  let temp = tStart;

  for (let s = 1; s <= steps; s++) {
    const varIdx = Math.floor(Math.random() * problem.n);
    const candidateBits = [...currentBits];
    candidateBits[varIdx] = candidateBits[varIdx] ? 0 : 1;
    const candidateEnergy = evaluateQubo(problem, candidateBits).energy;
    const delta = candidateEnergy - currentEnergy;

    const accepted = delta <= 0 || Math.random() < Math.exp(-delta / Math.max(temp, 1e-6));
    if (accepted) {
      currentBits = candidateBits;
      currentEnergy = candidateEnergy;
      if (currentEnergy < bestEnergy) {
        bestEnergy = currentEnergy;
        bestBits = [...currentBits];
      }
    }

    history.push({
      step: s,
      temperature: roundClean(temp),
      bits: [...currentBits],
      energy: currentEnergy,
      accepted,
      flippedVar: varIdx,
      bestEnergy,
      bestBits: [...bestBits],
    });

    temp *= coolingRatio;
  }

  return history;
}

/**
 * Exact p-layer QAOA statevector simulation in the browser (fast for n <= 10).
 * Convention:
 *   |psi_0> = |+>^{\otimes n}
 *   U_C(gamma) = exp(-i * gamma * E(z))
 *   U_B(beta)  = prod_k exp(-i * beta * X_k)
 */
export function simulateQAOA(
  problem: QuboProblem,
  gammas: number[],
  betas: number[],
  spectrum?: QuboSpectrum
): QaoaResult {
  const spec = spectrum ?? computeEnergySpectrum(problem);
  const n = problem.n;
  const dim = 1 << n;

  const real = new Float64Array(dim);
  const imag = new Float64Array(dim);
  const initAmp = 1 / Math.sqrt(dim);
  real.fill(initAmp);

  const layers = Math.min(gammas.length, betas.length);
  for (let layer = 0; layer < layers; layer++) {
    const gamma = gammas[layer];
    const beta = betas[layer];

    // Cost operator U_C(gamma): diagonal phase rotation
    for (let idx = 0; idx < dim; idx++) {
      const angle = -gamma * spec.entries[idx].energy;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const r = real[idx];
      const im = imag[idx];
      real[idx] = r * cosA - im * sinA;
      imag[idx] = r * sinA + im * cosA;
    }

    // Mixer operator U_B(beta): single-qubit exp(-i * beta * X_k)
    const cosB = Math.cos(beta);
    const sinB = Math.sin(beta);
    for (let q = 0; q < n; q++) {
      const bitMask = 1 << (n - 1 - q);
      for (let idx = 0; idx < dim; idx++) {
        if ((idx & bitMask) === 0) {
          const partner = idx | bitMask;
          const r0 = real[idx];
          const i0 = imag[idx];
          const r1 = real[partner];
          const i1 = imag[partner];

          // a0' = cos(beta)*a0 - i*sin(beta)*a1
          real[idx] = cosB * r0 + sinB * i1;
          imag[idx] = cosB * i0 - sinB * r1;
          // a1' = cos(beta)*a1 - i*sin(beta)*a0
          real[partner] = cosB * r1 + sinB * i0;
          imag[partner] = cosB * i1 - sinB * r0;
        }
      }
    }
  }

  const probabilities = new Array<number>(dim);
  let expectedEnergy = 0;
  let groundStateProb = 0;
  let feasibleOptimalProb = 0;
  let maxProb = -1;
  let bestIdx = 0;

  const feasibleOptEnergy =
    spec.feasibleGroundStates.length > 0 ? spec.feasibleGroundStates[0].energy : spec.minEnergy;

  for (let idx = 0; idx < dim; idx++) {
    const p = real[idx] * real[idx] + imag[idx] * imag[idx];
    probabilities[idx] = p;
    const entry = spec.entries[idx];
    expectedEnergy += p * entry.energy;
    if (entry.isGroundState) {
      groundStateProb += p;
    }
    if (entry.feasible && Math.abs(entry.energy - feasibleOptEnergy) <= 1e-7) {
      feasibleOptimalProb += p;
    }
    if (p > maxProb) {
      maxProb = p;
      bestIdx = idx;
    }
  }

  return {
    probabilities,
    expectedEnergy: roundClean(expectedEnergy),
    groundStateProb,
    feasibleOptimalProb,
    mostLikelyBitstring: spec.entries[bestIdx].bitstring,
    mostLikelyProb: maxProb,
  };
}

/**
 * Compute p=1 QAOA parameter landscape grid over gamma in [0, gammaMax] and beta in [0, betaMax].
 */
export function computeQAOALandscape(
  problem: QuboProblem,
  gammaSteps = 36,
  betaSteps = 30,
  gammaMax = 2 * Math.PI,
  betaMax = Math.PI
): QaoaLandscape {
  const spectrum = computeEnergySpectrum(problem);
  const gammaValues: number[] = [];
  const betaValues: number[] = [];

  for (let gi = 0; gi < gammaSteps; gi++) {
    gammaValues.push((gi / (gammaSteps - 1)) * gammaMax);
  }
  for (let bi = 0; bi < betaSteps; bi++) {
    betaValues.push((bi / (betaSteps - 1)) * betaMax);
  }

  let minExpectedEnergy = Infinity;
  let maxExpectedEnergy = -Infinity;
  let bestGamma = 0;
  let bestBeta = 0;

  let maxGroundProb = -Infinity;
  let bestProbGamma = 0;
  let bestProbBeta = 0;

  const grid: QaoaLandscapePoint[][] = [];
  for (let bi = 0; bi < betaSteps; bi++) {
    const row: QaoaLandscapePoint[] = [];
    const beta = betaValues[bi];
    for (let gi = 0; gi < gammaSteps; gi++) {
      const gamma = gammaValues[gi];
      const res = simulateQAOA(problem, [gamma], [beta], spectrum);
      if (res.expectedEnergy < minExpectedEnergy) {
        minExpectedEnergy = res.expectedEnergy;
        bestGamma = gamma;
        bestBeta = beta;
      }
      if (res.expectedEnergy > maxExpectedEnergy) {
        maxExpectedEnergy = res.expectedEnergy;
      }
      if (res.groundStateProb > maxGroundProb) {
        maxGroundProb = res.groundStateProb;
        bestProbGamma = gamma;
        bestProbBeta = beta;
      }
      row.push({
        gamma,
        beta,
        expectedEnergy: res.expectedEnergy,
        groundStateProb: res.groundStateProb,
      });
    }
    grid.push(row);
  }

  return {
    gammaValues,
    betaValues,
    grid,
    minExpectedEnergy,
    maxExpectedEnergy,
    bestGamma,
    bestBeta,
    maxGroundProb,
    bestProbGamma,
    bestProbBeta,
  };
}

/**
 * Helper: format polynomial terms as readable strings or LaTeX.
 */
export function formatQuboPolynomial(problem: QuboProblem): string {
  const terms: string[] = [];
  const { n, Q, offset } = problem;

  for (let i = 0; i < n; i++) {
    const c = roundClean(Q[i][i]);
    if (Math.abs(c) < 1e-7) continue;
    const sign = c < 0 ? '-' : terms.length > 0 ? '+' : '';
    const abs = Math.abs(c);
    const coeff = abs === 1 ? '' : `${abs}`;
    terms.push(`${sign} ${coeff}x_${i + 1}`.trim());
  }

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const c = roundClean(Q[i][j]);
      if (Math.abs(c) < 1e-7) continue;
      const sign = c < 0 ? '-' : terms.length > 0 ? '+' : '';
      const abs = Math.abs(c);
      const coeff = abs === 1 ? '' : `${abs}`;
      terms.push(`${sign} ${coeff}x_${i + 1}x_${j + 1}`.trim());
    }
  }

  const off = roundClean(offset);
  if (Math.abs(off) >= 1e-7 || terms.length === 0) {
    const sign = off < 0 ? '-' : terms.length > 0 ? '+' : '';
    terms.push(`${sign} ${Math.abs(off)}`.trim());
  }

  return terms.join(' ');
}

/**
 * Build Python snippet using dimod / dwave-samplers for learners who want to take it into Python.
 */
export function generatePythonSnippet(problem: QuboProblem): string {
  const lines: string[] = [
    '# Install: pip install dimod',
    'import dimod',
    '',
    'Q = {',
  ];
  for (let i = 0; i < problem.n; i++) {
    for (let j = i; j < problem.n; j++) {
      const val = roundClean(problem.Q[i][j]);
      if (Math.abs(val) > 1e-7) {
        lines.push(`    (${i}, ${j}): ${val},  # ${problem.labels[i]}${i === j ? '' : ' * ' + problem.labels[j]}`);
      }
    }
  }
  lines.push('}');
  lines.push(`bqm = dimod.BinaryQuadraticModel.from_qubo(Q, offset=${roundClean(problem.offset)})`);
  lines.push('sampleset = dimod.ExactSolver().sample(bqm)');
  lines.push('print(sampleset.first)');
  return lines.join('\n');
}

/**
 * Build modern Qiskit 1.x+ QuadraticProgram + QAOA snippet for the current QUBO.
 */
export function generateQiskitSnippet(problem: QuboProblem, reps = 1): string {
  const linearEntries: string[] = [];
  const quadEntries: string[] = [];

  for (let i = 0; i < problem.n; i++) {
    const val = roundClean(problem.Q[i][i]);
    if (Math.abs(val) > 1e-7) {
      linearEntries.push(`"x${i + 1}": ${val}`);
    }
    for (let j = i + 1; j < problem.n; j++) {
      const qval = roundClean(problem.Q[i][j]);
      if (Math.abs(qval) > 1e-7) {
        quadEntries.push(`("x${i + 1}", "x${j + 1}"): ${qval}`);
      }
    }
  }

  const lines: string[] = [
    '# Install: pip install qiskit qiskit-optimization',
    'from qiskit.primitives import StatevectorSampler',
    'from qiskit_optimization import QuadraticProgram',
    'from qiskit_optimization.algorithms import MinimumEigenOptimizer',
    'from qiskit_optimization.minimum_eigensolvers import QAOA',
    'from qiskit_optimization.optimizers import COBYLA',
    '',
    'qp = QuadraticProgram()',
    ...Array.from({ length: problem.n }, (_, i) => `qp.binary_var("x${i + 1}")`),
    '',
    'qp.minimize(',
    `    constant=${roundClean(problem.offset)},`,
    `    linear={${linearEntries.join(', ')}},`,
    `    quadratic={${quadEntries.join(', ')}},`,
    ')',
    '',
    '# Convert QUBO -> Ising Hamiltonian (Pauli-Z terms + offset)',
    'ising_op, ising_offset = qp.to_ising()',
    '',
    `qaoa = QAOA(sampler=StatevectorSampler(), optimizer=COBYLA(), reps=${reps})`,
    'result = MinimumEigenOptimizer(qaoa).solve(qp)',
    'print("x =", result.x, "E =", result.fval)',
  ];

  return lines.join('\n');
}

function roundClean(v: number): number {
  return Math.round(v * 10000) / 10000;
}
