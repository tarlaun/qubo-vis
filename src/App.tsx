import { useMemo, useState, useCallback } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  QuboProblem,
  computeEnergySpectrum,
  evaluateQubo,
  formatQuboPolynomial,
} from './engine/qubo';
import {
  PRESETS,
  DEFAULT_PARTY_EDGES,
  DEFAULT_SERVER_COSTS,
  PartyEdge,
  buildMaxCutQubo,
  buildCardinalityQubo,
} from './engine/presets';
import { parseQuboFormula } from './engine/parser';
import { MathBlock } from './components/MathBlock';
import { GuidedTutorial, CHAPTERS, ChapterContent } from './components/GuidedTutorial';
import { DomainCanvas } from './components/DomainCanvas';
import { MatrixHeatmap } from './components/MatrixHeatmap';
import { EnergySpectrumChart } from './components/EnergySpectrumChart';
import { SolverArena } from './components/SolverArena';

const DEFAULT_FORMULA = '2*x1 + 3*x2 + 5*x3 + 4*x4 + 4*(x1 + x2 + x3 + x4 - 2)^2';

export function App() {
  const [activeChapterId, setActiveChapterId] = useState<string>(CHAPTERS[0].id);
  const [isSandbox, setIsSandbox] = useState(false);

  const [presetId, setPresetId] = useState<string>(PRESETS[0].id);
  const [bits, setBits] = useState<number[]>(PRESETS[0].defaultBits);

  // Editable Lesson 1 (Max-Cut) & Lesson 2 (Servers)
  const [partyEdges, setPartyEdges] = useState<PartyEdge[]>(DEFAULT_PARTY_EDGES);
  const [serverCosts, setServerCosts] = useState<number[]>(DEFAULT_SERVER_COSTS);
  const [targetK, setTargetK] = useState<number>(2);
  const [penalty, setPenalty] = useState<number>(4);

  // Formula Studio state
  const [formulaText, setFormulaText] = useState<string>(DEFAULT_FORMULA);
  const [formulaError, setFormulaError] = useState<string | null>(null);
  const [customProblem, setCustomProblem] = useState<QuboProblem>(() => {
    return parseQuboFormula(DEFAULT_FORMULA).problem!;
  });
  const [customBits, setCustomBits] = useState<number[]>([1, 1, 0, 0]);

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
    if (activePreset.domain === 'maxcut') {
      return buildMaxCutQubo(
        'party-maxcut',
        'Separating Rivals (Max-Cut)',
        ['Alice', 'Bob', 'Cleo', 'Devon', 'Eli'],
        partyEdges
      );
    }
    if (activePreset.domain === 'cardinality') {
      return buildCardinalityQubo(
        'server-cardinality',
        'Minimum-Cost Server Allocation',
        ['Server 1', 'Server 2', 'Server 3', 'Server 4'],
        serverCosts,
        targetK,
        penalty
      );
    }
    return activePreset.buildProblem(penalty);
  }, [isSandbox, customProblem, activePreset, partyEdges, serverCosts, targetK, penalty]);

  const domain = isSandbox ? 'custom' : activePreset.domain;
  const activeBits = useMemo(() => {
    const raw = isSandbox ? customBits : bits;
    if (raw.length === problem.n) return raw;
    return Array.from({ length: problem.n }, (_, i) => raw[i] ?? 0);
  }, [isSandbox, customBits, bits, problem.n]);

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
      const next = [...activeBits];
      next[index] = next[index] ? 0 : 1;
      handleSetBits(next);
    },
    [activeBits, handleSetBits]
  );

  const handleSelectChapter = (chapter: ChapterContent) => {
    setIsSandbox(false);
    setActiveChapterId(chapter.id);
    const nextPreset = PRESETS.find((p) => p.id === chapter.presetId) ?? PRESETS[0];
    setPresetId(nextPreset.id);
    setBits(nextPreset.defaultBits);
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
    setMatrixMode('qubo');
  };

  const handleEditMatrixCell = (i: number, j: number, value: number) => {
    if (!isSandbox) return;
    const nextQ = customProblem.Q.map((row) => [...row]);
    nextQ[i][j] = value;
    const nextProblem = { ...customProblem, Q: nextQ };
    setCustomProblem(nextProblem);
    setFormulaText(formatQuboPolynomial(nextProblem).replace(/_/g, ''));
    setFormulaError(null);
  };

  const isGround =
    Math.abs(evaluation.energy - spectrum.minEnergy) < 1e-6 && evaluation.feasible;

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f7f4] text-[#141413]">
      {/* Minimal Header */}
      <header className="border-b border-[#e4e2dc] bg-[#f8f7f4]/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-13 flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <span className="font-editorial text-lg font-medium tracking-tight text-stone-900">
              QUBO Studio
            </span>
            <span className="text-xs text-stone-400 hidden sm:inline">
              Quantum Optimization &amp; Ising Modeling
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className="text-stone-600">
              x = <strong className="text-stone-900">{evaluation.bitstring}</strong>
            </span>
            <span className="text-stone-300">/</span>
            <span className={isGround ? 'text-[#0d6e6e] font-semibold' : 'text-stone-700'}>
              E = {evaluation.energy}
              {isGround ? ' (opt)' : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                const target = spectrum.feasibleGroundStates[0] ?? spectrum.groundStates[0];
                if (target) handleSetBits(target.bits);
              }}
              className="px-2.5 py-1 rounded border border-[#e4e2dc] bg-white text-stone-800 hover:border-stone-400 font-sans text-[11px] font-medium transition-colors"
            >
              Jump to Optimum
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* One-line orientation */}
        <p className="text-xs text-stone-500 max-w-2xl leading-relaxed">
          <strong className="font-medium text-stone-800">What is a QUBO?</strong> It turns yes/no puzzles into an energy score where the <strong className="font-medium text-stone-800">lowest energy</strong> is the best answer—the exact format quantum annealers and QAOA solve.
        </p>

        {/* Curriculum + Chapter Brief */}
        <GuidedTutorial
          activeChapterId={activeChapterId}
          onSelectChapter={handleSelectChapter}
          onOpenSandbox={handleOpenSandbox}
          isSandbox={isSandbox}
        />

        {/* Primary Synchronized Workbench */}
        <section className="flex flex-col gap-5">
          {/* Row 1: Domain Model + Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 rounded-md border border-[#e4e2dc] bg-white p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500">
                  1 · Model &amp; Decisions
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    if (isSandbox) {
                      setCustomBits(Array(problem.n).fill(0));
                    } else {
                      setPartyEdges(DEFAULT_PARTY_EDGES);
                      setServerCosts(DEFAULT_SERVER_COSTS);
                      setTargetK(2);
                      setPenalty(4);
                      setBits(activePreset.defaultBits);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-stone-400 hover:text-stone-800"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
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
                partyEdges={partyEdges}
                onPartyEdgesChange={setPartyEdges}
                serverCosts={serverCosts}
                onServerCostsChange={setServerCosts}
                targetK={targetK}
                onTargetKChange={setTargetK}
                penalty={penalty}
                onPenaltyChange={setPenalty}
                formulaText={formulaText}
                formulaError={formulaError}
                onFormulaChange={(txt, parsed) => {
                  setFormulaText(txt);
                  if (parsed) {
                    setFormulaError(null);
                    setCustomProblem(parsed);
                  } else {
                    setFormulaError(parseQuboFormula(txt).error ?? 'Invalid formula');
                  }
                }}
              />
            </div>

            <div className="lg:col-span-6 rounded-md border border-[#e4e2dc] bg-white p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500">
                  2 · {matrixMode === 'qubo' ? 'QUBO Matrix Q' : 'Ising Hamiltonian (h, J)'}
                </h3>
                <div className="inline-flex rounded border border-[#e4e2dc] bg-[#faf9f6] p-0.5 text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => setMatrixMode('qubo')}
                    className={`px-2 py-0.5 rounded-xs ${
                      matrixMode === 'qubo' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-500'
                    }`}
                  >
                    QUBO
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatrixMode('ising')}
                    className={`px-2 py-0.5 rounded-xs ${
                      matrixMode === 'ising' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-500'
                    }`}
                  >
                    Ising
                  </button>
                </div>
              </div>

              <MatrixHeatmap
                problem={problem}
                bits={activeBits}
                mode={matrixMode}
                hoveredPair={hoveredPair}
                onHoverPair={setHoveredPair}
                editable={isSandbox}
                onEditCell={handleEditMatrixCell}
              />

              <div className="mt-auto border-t border-stone-100 pt-2.5 flex flex-col gap-1.5">
                <div className="overflow-x-auto text-xs text-stone-900">
                  <MathBlock tex={`E(x) = ${polyString}`} />
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] font-mono tabular-nums text-stone-500">
                  <span>linear {evaluation.linearPart}</span>
                  <span>quadratic {evaluation.quadraticPart}</span>
                  <span>offset {evaluation.offset}</span>
                  <span className="text-stone-900 font-semibold">total {evaluation.energy}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Energy Spectrum */}
          <div className="rounded-md border border-[#e4e2dc] bg-white p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2">
              <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500">
                3 · Energy Spectrum
              </h3>
              <span className="text-xs font-mono tabular-nums text-stone-600">
                ground:{' '}
                <strong className="text-[#0d6e6e]">
                  {spectrum.groundStates
                    .slice(0, 3)
                    .map((g) => g.bitstring)
                    .join(', ')}
                </strong>
              </span>
            </div>

            <EnergySpectrumChart
              spectrum={spectrum}
              currentBits={activeBits}
              onSelectBits={handleSetBits}
              qaoaProbs={qaoaProbs}
            />
          </div>

          {/* Row 3: Quantum & Classical Solvers */}
          <div className="rounded-md border border-[#e4e2dc] bg-white p-4 sm:p-5 flex flex-col gap-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500">
              4 · Solvers &amp; Quantum Simulation
            </h3>
            <SolverArena
              problem={problem}
              spectrum={spectrum}
              currentBits={activeBits}
              onApplyBits={handleSetBits}
              onQaoaProbsChange={setQaoaProbs}
            />
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
