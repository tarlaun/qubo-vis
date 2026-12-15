import { useEffect, useMemo, useState } from 'react';
import { Play, RotateCcw, Sparkles, Copy, Check } from 'lucide-react';
import {
  QuboProblem,
  QuboSpectrum,
  AnnealingStep,
  runSimulatedAnnealing,
  simulateQAOA,
  computeQAOALandscape,
  generatePythonSnippet,
} from '../engine/qubo';
import { MathBlock } from './MathBlock';

interface SolverArenaProps {
  problem: QuboProblem;
  spectrum: QuboSpectrum;
  currentBits: number[];
  onApplyBits: (bits: number[]) => void;
  onQaoaProbsChange: (probs: number[] | undefined) => void;
}

type SolverTab = 'qaoa' | 'annealing' | 'tunneling' | 'python';

export function SolverArena({
  problem,
  spectrum,
  currentBits,
  onApplyBits,
  onQaoaProbsChange,
}: SolverArenaProps) {
  const [tab, setTab] = useState<SolverTab>('qaoa');

  // --- Simulated Annealing State ---
  const [saSteps, setSaSteps] = useState<AnnealingStep[]>(() =>
    runSimulatedAnnealing(problem, { steps: 60, initialBits: currentBits })
  );
  const [saCursor, setSaCursor] = useState(0);
  const [saPlaying, setSaPlaying] = useState(false);

  useEffect(() => {
    const fresh = runSimulatedAnnealing(problem, { steps: 60, initialBits: currentBits });
    setSaSteps(fresh);
    setSaCursor(0);
    setSaPlaying(false);
  }, [problem]);

  useEffect(() => {
    if (!saPlaying) return;
    if (saCursor >= saSteps.length - 1) {
      setSaPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      const next = saCursor + 1;
      setSaCursor(next);
      onApplyBits(saSteps[next].bits);
    }, 90);
    return () => clearTimeout(timer);
  }, [saPlaying, saCursor, saSteps, onApplyBits]);

  // --- QAOA State ---
  const [qaoaDepth, setQaoaDepth] = useState<1 | 2>(1);
  const [gamma1, setGamma1] = useState(0.75);
  const [beta1, setBeta1] = useState(0.55);
  const [gamma2, setGamma2] = useState(1.1);
  const [beta2, setBeta2] = useState(0.35);

  const landscape = useMemo(
    () => computeQAOALandscape(problem, 32, 26, Math.PI, Math.PI / 2),
    [problem]
  );

  const qaoaResult = useMemo(() => {
    const gammas = qaoaDepth === 1 ? [gamma1] : [gamma1, gamma2];
    const betas = qaoaDepth === 1 ? [beta1] : [beta1, beta2];
    return simulateQAOA(problem, gammas, betas, spectrum);
  }, [problem, spectrum, qaoaDepth, gamma1, beta1, gamma2, beta2]);

  useEffect(() => {
    if (tab === 'qaoa') {
      onQaoaProbsChange(qaoaResult.probabilities);
    } else {
      onQaoaProbsChange(undefined);
    }
  }, [tab, qaoaResult, onQaoaProbsChange]);

  // --- Tunneling Toy State ---
  const [barrierWidth, setBarrierWidth] = useState(0.25); // 0.1 (thin) to 0.9 (wide)
  const [barrierHeight, setBarrierHeight] = useState(0.8); // 0.2 to 1.0
  const [annealProgress, setAnnealProgress] = useState(0.55);

  // --- Python Copy ---
  const [copied, setCopied] = useState(false);
  const pythonCode = useMemo(() => generatePythonSnippet(problem), [problem]);

  const handleCopyPython = () => {
    navigator.clipboard?.writeText(pythonCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  // Approximate tunneling probability ~ exp(-width * sqrt(height)) vs thermal exp(-height / T)
  const tunnelingScore = Math.exp(-3.4 * barrierWidth * Math.sqrt(barrierHeight));
  const thermalScore = Math.exp(-3.4 * barrierHeight);

  return (
    <div className="flex flex-col gap-3">
      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-stone-200 pb-2">
        {(
          [
            { id: 'qaoa', label: 'QAOA Quantum Simulator' },
            { id: 'annealing', label: 'Simulated Annealing' },
            { id: 'tunneling', label: 'Tunneling vs. Thermal' },
            { id: 'python', label: 'Python (dimod)' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              tab === t.id
                ? 'bg-stone-900 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: QAOA */}
      {tab === 'qaoa' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Interactive (gamma, beta) heatmap */}
          <div className="lg:col-span-7 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-stone-700">
                <MathBlock tex="p=1" /> Landscape <MathBlock tex="\langle E(\gamma, \beta) \rangle" />
              </span>
              <button
                type="button"
                onClick={() => {
                  setGamma1(Number(landscape.bestProbGamma.toFixed(3)));
                  setBeta1(Number(landscape.bestProbBeta.toFixed(3)));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 text-white text-[11px] font-medium hover:bg-indigo-700"
              >
                <Sparkles className="w-3 h-3" /> Snap to Best (γ, β)
              </button>
            </div>

            <div className="relative rounded-lg border border-stone-200 bg-white p-2">
              <svg
                viewBox="0 0 320 200"
                className="w-full h-48 cursor-crosshair select-none rounded"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
                  setGamma1(Number((nx * Math.PI).toFixed(3)));
                  setBeta1(Number((ny * (Math.PI / 2)).toFixed(3)));
                }}
              >
                {landscape.grid.map((row, bi) =>
                  row.map((pt, gi) => {
                    const cellW = 320 / landscape.gammaValues.length;
                    const cellH = 200 / landscape.betaValues.length;
                    const range = Math.max(
                      1e-5,
                      landscape.maxExpectedEnergy - landscape.minExpectedEnergy
                    );
                    const norm = (pt.expectedEnergy - landscape.minExpectedEnergy) / range;
                    // Low energy = rich teal/indigo; high energy = warm sand/amber
                    const r = Math.round(15 + norm * 230);
                    const g = Math.round(118 + norm * 90);
                    const b = Math.round(130 - norm * 50);
                    return (
                      <rect
                        key={`${bi}-${gi}`}
                        x={gi * cellW}
                        y={200 - (bi + 1) * cellH}
                        width={cellW + 0.6}
                        height={cellH + 0.6}
                        fill={`rgb(${r}, ${g}, ${b})`}
                      />
                    );
                  })
                )}

                {/* Optimal ground-prob marker */}
                <circle
                  cx={(landscape.bestProbGamma / Math.PI) * 320}
                  cy={200 - (landscape.bestProbBeta / (Math.PI / 2)) * 200}
                  r={5}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                  strokeDasharray="2,2"
                />

                {/* Current user crosshair */}
                <circle
                  cx={(gamma1 / Math.PI) * 320}
                  cy={200 - (beta1 / (Math.PI / 2)) * 200}
                  r={6}
                  fill="#4f46e5"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              </svg>
              <div className="flex justify-between text-[10px] font-mono text-stone-500 mt-1 px-1">
                <span>γ = 0</span>
                <span>Cost angle γ → π</span>
                <span>γ = π</span>
              </div>
            </div>
            <p className="text-[11px] text-stone-500">
              Click anywhere on the contour map to steer the quantum circuit. Dark teal valleys mark low-energy parameters; the dashed circle marks peak ground-state probability.
            </p>
          </div>

          {/* Right: Sliders + Live Metrics */}
          <div className="lg:col-span-5 flex flex-col gap-3 rounded-lg border border-stone-200 bg-stone-50/60 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-800">Circuit Parameters</span>
              <div className="inline-flex rounded border border-stone-200 bg-white p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setQaoaDepth(1)}
                  className={`px-2 py-0.5 rounded ${
                    qaoaDepth === 1 ? 'bg-stone-900 text-white' : 'text-stone-600'
                  }`}
                >
                  p = 1
                </button>
                <button
                  type="button"
                  onClick={() => setQaoaDepth(2)}
                  className={`px-2 py-0.5 rounded ${
                    qaoaDepth === 2 ? 'bg-stone-900 text-white' : 'text-stone-600'
                  }`}
                >
                  p = 2
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between">
                <span>
                  Layer 1 Cost <MathBlock tex="\gamma_1" />
                </span>
                <span className="font-mono text-stone-700">{gamma1.toFixed(2)} rad</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.PI}
                step={0.001}
                value={gamma1}
                onChange={(e) => setGamma1(parseFloat(e.target.value))}
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between">
                <span>
                  Layer 1 Mixer <MathBlock tex="\beta_1" />
                </span>
                <span className="font-mono text-stone-700">{beta1.toFixed(2)} rad</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.PI / 2}
                step={0.001}
                value={beta1}
                onChange={(e) => setBeta1(parseFloat(e.target.value))}
              />
            </label>

            {qaoaDepth === 2 && (
              <>
                <label className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between">
                    <span>
                      Layer 2 Cost <MathBlock tex="\gamma_2" />
                    </span>
                    <span className="font-mono text-stone-700">{gamma2.toFixed(2)} rad</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.PI}
                    step={0.02}
                    value={gamma2}
                    onChange={(e) => setGamma2(parseFloat(e.target.value))}
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between">
                    <span>
                      Layer 2 Mixer <MathBlock tex="\beta_2" />
                    </span>
                    <span className="font-mono text-stone-700">{beta2.toFixed(2)} rad</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.PI / 2}
                    step={0.02}
                    value={beta2}
                    onChange={(e) => setBeta2(parseFloat(e.target.value))}
                  />
                </label>
              </>
            )}

            {/* Live Quantum Measurement Readout */}
            <div className="border-t border-stone-200 pt-2.5 flex flex-col gap-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-600">Expected Energy ⟨H⟩:</span>
                <span className="font-mono font-bold text-stone-900">
                  {qaoaResult.expectedEnergy.toFixed(2)} (min: {spectrum.minEnergy})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Ground-State Prob:</span>
                <span className="font-mono font-bold text-indigo-700">
                  {(qaoaResult.groundStateProb * 100).toFixed(1)}%{' '}
                  <span className="text-[10px] font-normal text-stone-500">
                    (uniform: {(100 * (spectrum.groundStates.length / (1 << problem.n))).toFixed(1)}%)
                  </span>
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-stone-600">Most Likely Outcome:</span>
                <button
                  type="button"
                  onClick={() => {
                    const entry = spectrum.entries.find(
                      (e) => e.bitstring === qaoaResult.mostLikelyBitstring
                    );
                    if (entry) onApplyBits(entry.bits);
                  }}
                  className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 hover:bg-indigo-200"
                >
                  |{qaoaResult.mostLikelyBitstring}⟩ ({(qaoaResult.mostLikelyProb * 100).toFixed(1)}%)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SIMULATED ANNEALING */}
      {tab === 'annealing' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (saCursor >= saSteps.length - 1) setSaCursor(0);
                  setSaPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
              >
                <Play className="w-3.5 h-3.5" />
                {saPlaying ? 'Pause' : 'Play Trajectory'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fresh = runSimulatedAnnealing(problem, { steps: 60 });
                  setSaSteps(fresh);
                  setSaCursor(0);
                  setSaPlaying(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-stone-200 bg-white text-stone-700 text-xs font-medium hover:bg-stone-50"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Re-run Random Walk
              </button>
            </div>
            <div className="text-xs font-mono text-stone-600">
              Step {saCursor}/{saSteps.length - 1} · T = {saSteps[saCursor]?.temperature.toFixed(2)} ·
              E = {saSteps[saCursor]?.energy} (Best: {saSteps[saCursor]?.bestEnergy})
            </div>
          </div>

          {/* Energy trajectory SVG */}
          <div className="rounded-lg border border-stone-200 bg-white p-3">
            <svg viewBox="0 0 420 120" className="w-full h-32">
              {/* Ground state reference line */}
              <line
                x1={0}
                y1={105}
                x2={420}
                y2={105}
                stroke="#0f766e"
                strokeDasharray="4,3"
                strokeWidth={1}
              />
              <polyline
                fill="none"
                stroke="#d97706"
                strokeWidth={2}
                points={saSteps
                  .map((s, idx) => {
                    const x = (idx / Math.max(1, saSteps.length - 1)) * 410 + 5;
                    const range = Math.max(1, spectrum.maxEnergy - spectrum.minEnergy);
                    const y = 105 - ((s.energy - spectrum.minEnergy) / range) * 90;
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />
              {/* Cursor marker */}
              {saSteps[saCursor] && (
                <circle
                  cx={(saCursor / Math.max(1, saSteps.length - 1)) * 410 + 5}
                  cy={
                    105 -
                    ((saSteps[saCursor].energy - spectrum.minEnergy) /
                      Math.max(1, spectrum.maxEnergy - spectrum.minEnergy)) *
                      90
                  }
                  r={4.5}
                  fill="#1c1917"
                />
              )}
            </svg>
            <input
              type="range"
              min={0}
              max={saSteps.length - 1}
              value={saCursor}
              onChange={(e) => {
                const idx = parseInt(e.target.value, 10);
                setSaPlaying(false);
                setSaCursor(idx);
                onApplyBits(saSteps[idx].bits);
              }}
              className="w-full mt-2 cursor-pointer"
            />
          </div>
          <p className="text-[11px] text-stone-500">
            At high temperature <MathBlock tex="T" />, Simulated Annealing accepts uphill moves with probability{' '}
            <MathBlock tex="e^{-\Delta E / T}" /> to escape traps; as <MathBlock tex="T \to 0" />, it freezes into a minimum.
          </p>
        </div>
      )}

      {/* TAB 3: TUNNELING VS THERMAL */}
      {tab === 'tunneling' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-7 rounded-lg border border-stone-200 bg-white p-3">
            <svg viewBox="0 0 360 155" className="w-full h-40">
              {/* Double-well potential curve with adjustable thin/tall barrier */}
              {(() => {
                const pts: string[] = [];
                const bw = 12 + barrierWidth * 58; // width in px
                const bh = 25 + barrierHeight * 75; // height in px
                for (let x = 10; x <= 350; x += 4) {
                  // Left well at x=95 (higher), right well at x=265 (global min)
                  const leftWell = -45 * Math.exp(-Math.pow((x - 95) / 36, 2));
                  const rightWell = -62 * Math.exp(-Math.pow((x - 265) / 36, 2));
                  const barrier = bh * Math.exp(-Math.pow((x - 180) / bw, 2));
                  const y = 95 + leftWell + rightWell + barrier;
                  pts.push(`${x},${Math.min(142, Math.max(12, y))}`);
                }
                return <polyline fill="none" stroke="#1c1917" strokeWidth={2.5} points={pts.join(' ')} />;
              })()}

              {/* Classical walker trapped in left well if barrier is high */}
              <circle
                cx={95 + (thermalScore > 0.35 ? annealProgress * 170 : Math.sin(annealProgress * 12) * 8)}
                cy={thermalScore > 0.35 ? 115 : 108}
                r={7}
                fill="#d97706"
              />
              <text x={95} y={148} textAnchor="middle" className="text-[10px] fill-stone-500">
                Local Trap
              </text>
              <text x={265} y={148} textAnchor="middle" className="text-[10px] fill-teal-700 font-semibold">
                Global Ground State
              </text>

              {/* Quantum wavepacket tunneling through */}
              <ellipse
                cx={95 + annealProgress * 170}
                cy={118}
                rx={16 + (1 - barrierWidth) * 10}
                ry={8}
                fill="#4f46e5"
                opacity={0.3 + 0.55 * tunnelingScore}
              />
              <line
                x1={115}
                y1={118}
                x2={245}
                y2={118}
                stroke="#4f46e5"
                strokeWidth={1.5}
                strokeDasharray="3,3"
                opacity={0.6}
              />
            </svg>
            <div className="flex justify-between text-[11px] px-1">
              <span className="text-amber-700 font-medium">● Classical Thermal Hopping</span>
              <span className="text-indigo-700 font-medium">⬬ Quantum Tunneling Wave</span>
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col gap-3 rounded-lg border border-stone-200 bg-stone-50/70 p-3.5 text-xs">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between">
                <span>Barrier Height (Thermal cost)</span>
                <span className="font-mono">{(barrierHeight * 10).toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={barrierHeight}
                onChange={(e) => setBarrierHeight(parseFloat(e.target.value))}
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between">
                <span>Barrier Width (Tunneling killer)</span>
                <span className="font-mono">{(barrierWidth * 10).toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={barrierWidth}
                onChange={(e) => setBarrierWidth(parseFloat(e.target.value))}
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between">
                <span>Annealing Schedule s</span>
                <span className="font-mono">{annealProgress.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={annealProgress}
                onChange={(e) => setAnnealProgress(parseFloat(e.target.value))}
              />
            </label>

            <div className="border-t border-stone-200 pt-2 flex flex-col gap-1 text-[11px] text-stone-600">
              <div>
                Thermal climb chance: <strong className="font-mono text-amber-700">{(thermalScore * 100).toFixed(1)}%</strong>
              </div>
              <div>
                Tunneling chance: <strong className="font-mono text-indigo-700">{(tunnelingScore * 100).toFixed(1)}%</strong>
              </div>
              <p className="text-stone-500 mt-1">
                Notice: Tall, <strong>narrow</strong> barriers defeat thermal hopping but allow quantum tunneling!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PYTHON EXPORT */}
      {tab === 'python' && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-stone-600">
            <span>Run this exact QUBO in Python with D-Wave&apos;s open-source `dimod` package:</span>
            <button
              type="button"
              onClick={handleCopyPython}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="rounded-lg border border-stone-200 bg-stone-900 text-stone-100 p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
            {pythonCode}
          </pre>
        </div>
      )}
    </div>
  );
}
