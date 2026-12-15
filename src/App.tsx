import { useMemo, useState, useCallback } from 'react';
import { Atom, RotateCcw, Sparkles, Layers } from 'lucide-react';
import {
  QuboProblem,
  computeEnergySpectrum,
  evaluateQubo,
  formatQuboPolynomial,
  normalizeUpperTriangular,
} from './engine/qubo';
import { PRESETS, GraphNodePos, DomainKind } from './engine/presets';
import { MathBlock } from './components/MathBlock';
import { GuidedTutorial, CHAPTERS, ChapterContent } from './components/GuidedTutorial';
import { DomainCanvas } from './components/DomainCanvas';
import { MatrixHeatmap } from './components/MatrixHeatmap';
import { EnergySpectrumChart } from './components/EnergySpectrumChart';
import { SolverArena } from './components/SolverArena';

const INITIAL_CUSTOM_PROBLEM: QuboProblem = {
  id: 'custom-qubo',
  title: 'Custom QUBO Graph',
  n: 4,
  labels: ['Var 1', 'Var 2', 'Var 3', 'Var 4'],
  Q: normalizeUpperTriangular([
    [-2, 4, 0, 0],
    [0, -1, 4, -2],
    [0, 0, -2, 4],
    [0, 0, 0, -1],
  ]),
  offset: 0,
};

const INITIAL_CUSTOM_POSITIONS: GraphNodePos[] = [
  { x: 110, y: 75 },
  { x: 295, y: 75 },
  { x: 295, y: 200 },
  { x: 110, y: 200 },
];

const PATTERNS = [
  {
    name: 'Not Equal (Max-Cut / XOR)',
    rule: 'x₁ ≠ x₂',
    tex: '-(x_1 - x_2)^2 = -x_1 - x_2 + 2x_1 x_2',
    note: 'Rewards opposite values (-1) and gives 0 when equal.',
  },
  {
    name: 'Must Be Equal (Agreement)',
    rule: 'x₁ = x₂',
    tex: '(x_1 - x_2)^2 = x_1 + x_2 - 2x_1 x_2',
    note: 'Equals 0 when x₁ = x₂, and +1 penalty when they differ.',
  },
  {
    name: 'Pick Exactly One (One-Hot)',
    rule: '∑ xᵢ = 1',
    tex: 'P\\left(\\sum_i x_i - 1\\right)^2 = -P\\sum_i x_i + 2P\\sum_{i<j} x_i x_j + P',
    note: 'Foundation of Graph Coloring, Scheduling, and TSP.',
  },
  {
    name: 'At Most One (Conflict)',
    rule: 'x₁ + x₂ ≤ 1',
    tex: 'P\\, x_1 x_2',
    note: 'Simplest constraint: zero unless both variables are 1 simultaneously.',
  },
];

export function App() {
  const [activeChapterId, setActiveChapterId] = useState<string>(CHAPTERS[0].id);
  const [isSandbox, setIsSandbox] = useState(false);

  const [presetId, setPresetId] = useState<string>(PRESETS[0].id);
  const [bits, setBits] = useState<number[]>(PRESETS[0].defaultBits);
  const [penalty, setPenalty] = useState<number>(3);

  const [customProblem, setCustomProblem] = useState<QuboProblem>(INITIAL_CUSTOM_PROBLEM);
  const [customPositions, setCustomPositions] = useState<GraphNodePos[]>(INITIAL_CUSTOM_POSITIONS);
  const [customBits, setCustomBits] = useState<number[]>([0, 1, 0, 1]);

  const [matrixMode, setMatrixMode] = useState<'qubo' | 'ising'>('qubo');
  const [viewAsIsing, setViewAsIsing] = useState(false);
  const [hoveredPair, setHoveredPair] = useState<[number, number] | null>(null);
  const [qaoaProbs, setQaoaProbs] = useState<number[] | undefined>(undefined);

  const activePreset = useMemo(
    () => PRESETS.find((p) => p.id === presetId) ?? PRESETS[0],
    [presetId]
  );

  const problem: QuboProblem = useMemo(() => {
    if (isSandbox) return customProblem;
    return activePreset.buildProblem(penalty);
  }, [isSandbox, customProblem, activePreset, penalty]);

  const domain: DomainKind = isSandbox ? 'custom' : activePreset.domain;
  const activeBits = isSandbox ? customBits : bits;

  const spectrum = useMemo(() => computeEnergySpectrum(problem), [problem]);
  const evaluation = useMemo(() => evaluateQubo(problem, activeBits), [problem, activeBits]);
  const polyString = useMemo(() => formatQuboPolynomial(problem), [problem]);

  const handleSetBits = useCallback(
    (nextBits: number[]) => {
      if (isSandbox) {
        setCustomBits(nextBits);
      } else {
        setBits(nextBits);
      }
    },
    [isSandbox]
  );

  const handleToggleBit = useCallback(
    (index: number) => {
      const target = isSandbox ? customBits : bits;
      const next = [...target];
      next[index] = next[index] ? 0 : 1;
      handleSetBits(next);
    },
    [isSandbox, customBits, bits, handleSetBits]
  );

  const handleSelectChapter = (chapter: ChapterContent) => {
    setIsSandbox(false);
    setActiveChapterId(chapter.id);
    const nextPreset = PRESETS.find((p) => p.id === chapter.presetId) ?? PRESETS[0];
    setPresetId(nextPreset.id);
    setBits(nextPreset.defaultBits);
    if (nextPreset.defaultPenalty !== undefined) {
      setPenalty(nextPreset.defaultPenalty);
    }
    if (nextPreset.domain === 'ising') {
      setViewAsIsing(true);
      setMatrixMode('ising');
    } else {
      setViewAsIsing(false);
      setMatrixMode('qubo');
    }
  };

  const handleOpenSandbox = () => {
    setIsSandbox(true);
    setViewAsIsing(false);
  };

  const isGround =
    Math.abs(evaluation.energy - spectrum.minEnergy) < 1e-6 && evaluation.feasible;

  return (
    <div className="min-h-screen flex flex-col bg-[#fcfbf8] text-[#1c1917]">
      {/* Editorial Header */}
      <header className="border-b border-stone-200/90 bg-white/80 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-800 text-white flex items-center justify-center">
              <Atom className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-stone-900">
                QUBO Studio
              </div>
              <div className="text-[11px] text-stone-500 hidden sm:block">
                Visualizing Quantum Optimization, Ising Spins & QAOA
              </div>
            </div>
          </div>

          {/* Current state status pill */}
          <div className="flex items-center gap-2.5 text-xs">
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-stone-100 border border-stone-200 font-mono">
              <span className="text-stone-500">x =</span>
              <span className="font-bold text-stone-900">{evaluation.bitstring}</span>
              <span className="text-stone-300">|</span>
              <span className="text-stone-500">E =</span>
              <span
                className={`font-bold ${
                  isGround ? 'text-teal-700' : 'text-amber-700'
                }`}
              >
                {evaluation.energy}
              </span>
              {isGround && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-700 text-white font-sans font-semibold">
                  Ground State
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (spectrum.feasibleGroundStates[0]) {
                  handleSetBits(spectrum.feasibleGroundStates[0].bits);
                } else if (spectrum.groundStates[0]) {
                  handleSetBits(spectrum.groundStates[0].bits);
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-teal-700/30 bg-teal-50 text-teal-900 font-medium hover:bg-teal-100 transition-colors"
              title="Jump to an optimal ground state"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Show Optimum</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-8">
        {/* Hero Intro */}
        <div className="max-w-3xl flex flex-col gap-2">
          <h1 className="text-3xl sm:text-4xl font-semibold text-stone-900 tracking-tight leading-tight">
            An Interactive Guide to QUBO &amp; Quantum Optimization
          </h1>
          <p className="text-base text-stone-600 leading-relaxed">
            How do real-world puzzles—like seating rivals, routing trucks, or picking servers—run on quantum hardware? Explore the journey from{' '}
            <strong className="font-medium text-stone-800">binary decisions</strong> to{' '}
            <strong className="font-medium text-stone-800">Ising magnets</strong> and{' '}
            <strong className="font-medium text-stone-800">QAOA interference</strong> using the synchronized four-lens workbench below.
          </p>
        </div>

        {/* Guided Curriculum Bar + Lesson Essay */}
        <GuidedTutorial
          activeChapterId={activeChapterId}
          onSelectChapter={handleSelectChapter}
          onOpenSandbox={handleOpenSandbox}
          isSandbox={isSandbox}
        />

        {/* SYNCHRONIZED 4-LENS WORKBENCH */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-800" />
              <h2 className="text-xl font-semibold text-stone-900">
                The 4-Lens Workbench:{' '}
                <span className="text-teal-800">{problem.title}</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                handleSetBits(isSandbox ? [0, 1, 0, 1].slice(0, problem.n) : activePreset.defaultBits)
              }
              className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset state
            </button>
          </div>

          {/* Top Row: Lens 1 (Domain) & Lens 2 (Matrix) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Lens 1 */}
            <div className="lg:col-span-6 rounded-xl border border-stone-200 bg-white p-4 sm:p-5 shadow-xs flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                    Lens 1 · Problem Domain
                  </span>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Interactive Decision Variables
                  </h3>
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                  n = {problem.n} ({1 << problem.n} states)
                </span>
              </div>

              <DomainCanvas
                domain={domain}
                problem={problem}
                spectrum={spectrum}
                bits={activeBits}
                onToggleBit={handleToggleBit}
                hoveredPair={hoveredPair}
                onHoverPair={setHoveredPair}
                viewAsIsing={viewAsIsing}
                onToggleViewAsIsing={() => {
                  setViewAsIsing((v) => !v);
                  setMatrixMode((m) => (m === 'qubo' ? 'ising' : 'qubo'));
                }}
                penalty={penalty}
                onPenaltyChange={setPenalty}
                targetK={activePreset.targetK}
                baseLinearWeights={activePreset.baseLinearWeights}
                customPositions={customPositions}
                onCustomChange={(nextProb, nextPos, nextB) => {
                  setCustomProblem(nextProb);
                  setCustomPositions(nextPos);
                  setCustomBits(nextB);
                }}
              />
            </div>

            {/* Lens 2 */}
            <div className="lg:col-span-6 rounded-xl border border-stone-200 bg-white p-4 sm:p-5 shadow-xs flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                    Lens 2 · Mathematical Formulation
                  </span>
                  <h3 className="text-sm font-semibold text-stone-900">
                    {matrixMode === 'qubo' ? 'QUBO Matrix Q' : 'Ising Hamiltonian (h, J)'}
                  </h3>
                </div>
                <div className="inline-flex rounded-md border border-stone-200 bg-stone-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMatrixMode('qubo')}
                    className={`px-2.5 py-1 rounded font-medium ${
                      matrixMode === 'qubo'
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    QUBO (0/1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatrixMode('ising')}
                    className={`px-2.5 py-1 rounded font-medium ${
                      matrixMode === 'ising'
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    Ising (±1)
                  </button>
                </div>
              </div>

              <MatrixHeatmap
                problem={problem}
                bits={activeBits}
                mode={matrixMode}
                hoveredPair={hoveredPair}
                onHoverPair={setHoveredPair}
              />

              {/* Live expanded equation */}
              <div className="mt-auto rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-2 flex flex-col gap-1">
                <span className="text-[11px] text-stone-500">Expanded Objective Function:</span>
                <div className="overflow-x-auto text-xs text-stone-900">
                  <MathBlock tex={`E(x) = ${polyString}`} />
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] font-mono text-stone-600 pt-1 border-t border-stone-200/70">
                  <span>Linear: {evaluation.linearPart}</span>
                  <span>Quadratic: {evaluation.quadraticPart}</span>
                  <span>Offset: {evaluation.offset}</span>
                  <span className="font-bold text-stone-900">Total E = {evaluation.energy}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Lens 3: Energy Landscape */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 sm:p-5 shadow-xs flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                  Lens 3 · Complete State Space
                </span>
                <h3 className="text-sm font-semibold text-stone-900">
                  Energy Landscape Across Bitstrings
                </h3>
              </div>
              <div className="text-xs font-mono text-stone-600">
                Min Energy: <strong className="text-teal-800">{spectrum.minEnergy}</strong> · Ground
                States:{' '}
                <strong className="text-teal-800">
                  {spectrum.groundStates
                    .slice(0, 3)
                    .map((g) => g.bitstring)
                    .join(', ')}
                  {spectrum.groundStates.length > 3 ? '…' : ''}
                </strong>
              </div>
            </div>

            <EnergySpectrumChart
              spectrum={spectrum}
              currentBits={activeBits}
              onSelectBits={handleSetBits}
              qaoaProbs={qaoaProbs}
            />
          </div>

          {/* Lens 4: Solver Arena */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 sm:p-5 shadow-xs flex flex-col gap-3">
            <div className="border-b border-stone-100 pb-2.5">
              <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                Lens 4 · Solving &amp; Quantum Algorithms
              </span>
              <h3 className="text-sm font-semibold text-stone-900">
                Quantum QAOA, Annealing &amp; Code Export
              </h3>
            </div>

            <SolverArena
              problem={problem}
              spectrum={spectrum}
              currentBits={activeBits}
              onApplyBits={handleSetBits}
              onQaoaProbsChange={setQaoaProbs}
            />
          </div>
        </section>

        {/* QUBO Modeling Patterns Cheat-Sheet */}
        <section className="flex flex-col gap-4 pt-4 border-t border-stone-200">
          <div>
            <h2 className="text-xl font-semibold text-stone-900">
              QUBO Modeling Cheat-Sheet
            </h2>
            <p className="text-sm text-stone-600">
              Almost every complex optimization problem (routing, scheduling, portfolio selection) is built from these four elementary gadgets.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PATTERNS.map((pat) => (
              <div
                key={pat.name}
                className="rounded-xl border border-stone-200 bg-white p-4 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-stone-900">{pat.name}</span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                    {pat.rule}
                  </span>
                </div>
                <div className="rounded-md bg-stone-50 border border-stone-200/80 px-3 py-2 overflow-x-auto text-xs">
                  <MathBlock tex={pat.tex} />
                </div>
                <p className="text-xs text-stone-600">{pat.note}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-white/60 py-6 mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <span>QUBO Studio · Interactive client-side QUBO, Ising &amp; QAOA simulator</span>
          <span>Zero backend required · Runs exact statevector quantum simulation in browser</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
