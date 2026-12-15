import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles, Copy, Check } from 'lucide-react';
import {
  QuboProblem,
  QuboSpectrum,
  AnnealingStep,
  runSimulatedAnnealing,
  simulateQAOA,
  computeQAOALandscape,
  generatePythonSnippet,
  generateQiskitSnippet,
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

/** Smooth canvas heatmap for E(gamma, beta) with bilinear interpolation */
function QaoaHeatmapCanvas({
  landscape,
  gamma1,
  beta1,
  onPick,
}: {
  landscape: ReturnType<typeof computeQAOALandscape>;
  gamma1: number;
  beta1: number;
  onPick: (gamma: number, beta: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const img = ctx.createImageData(w, h);
    const data = img.data;

    const rows = landscape.betaValues.length;
    const cols = landscape.gammaValues.length;
    const minE = landscape.minExpectedEnergy;
    const range = Math.max(1e-6, landscape.maxExpectedEnergy - minE);

    for (let py = 0; py < h; py++) {
      // py = 0 is top (beta = max), py = h-1 is bottom (beta = 0)
      const fy = (1 - py / (h - 1)) * (rows - 1);
      const y0 = Math.floor(fy);
      const y1 = Math.min(rows - 1, y0 + 1);
      const ty = fy - y0;

      for (let px = 0; px < w; px++) {
        const fx = (px / (w - 1)) * (cols - 1);
        const x0 = Math.floor(fx);
        const x1 = Math.min(cols - 1, x0 + 1);
        const tx = fx - x0;

        const e00 = landscape.grid[y0][x0].expectedEnergy;
        const e10 = landscape.grid[y0][x1].expectedEnergy;
        const e01 = landscape.grid[y1][x0].expectedEnergy;
        const e11 = landscape.grid[y1][x1].expectedEnergy;

        const e =
          (e00 * (1 - tx) + e10 * tx) * (1 - ty) +
          (e01 * (1 - tx) + e11 * tx) * ty;

        const t = Math.max(0, Math.min(1, (e - minE) / range));
        // Refined scientific palette: deep cobalt/teal valley (#134e6f) -> sand (#f3efe6) -> terracotta (#c2410c)
        let r: number;
        let g: number;
        let b: number;
        if (t < 0.5) {
          const u = t * 2;
          r = Math.round(18 + u * (242 - 18));
          g = Math.round(78 + u * (238 - 78));
          b = Math.round(115 + u * (228 - 115));
        } else {
          const u = (t - 0.5) * 2;
          r = Math.round(242 - u * (242 - 185));
          g = Math.round(238 - u * (238 - 78));
          b = Math.round(228 - u * (228 - 55));
        }

        const idx = (py * w + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [landscape]);

  const handlePointer = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    onPick(Number((nx * Math.PI).toFixed(3)), Number((ny * (Math.PI / 2)).toFixed(3)));
  };

  const cxPct = (gamma1 / Math.PI) * 100;
  const cyPct = (1 - beta1 / (Math.PI / 2)) * 100;
  const bestXPct = (landscape.bestProbGamma / Math.PI) * 100;
  const bestYPct = (1 - landscape.bestProbBeta / (Math.PI / 2)) * 100;

  return (
    <div
      onClick={handlePointer}
      onMouseMove={(e) => {
        if (e.buttons === 1) handlePointer(e);
      }}
      className="relative w-full h-44 rounded-md overflow-hidden border border-[#e4e2dc] cursor-crosshair select-none"
    >
      <canvas ref={canvasRef} width={280} height={176} className="w-full h-full block" />

      {/* Dashed target circle at highest ground-state probability */}
      <div
        className="absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full border-[1.5px] border-dashed border-white pointer-events-none"
        style={{ left: `${bestXPct}%`, top: `${bestYPct}%` }}
        title="Peak ground-state probability"
      />

      {/* Crosshair reticle */}
      <div
        className="absolute inset-y-0 w-px bg-white/40 pointer-events-none"
        style={{ left: `${cxPct}%` }}
      />
      <div
        className="absolute inset-x-0 h-px bg-white/40 pointer-events-none"
        style={{ top: `${cyPct}%` }}
      />
      <div
        className="absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full bg-[#2541b2] border-2 border-white shadow pointer-events-none"
        style={{ left: `${cxPct}%`, top: `${cyPct}%` }}
      />
    </div>
  );
}

export function SolverArena({
  problem,
  spectrum,
  currentBits,
  onApplyBits,
  onQaoaProbsChange,
}: SolverArenaProps) {
  const [tab, setTab] = useState<SolverTab>('qaoa');

  // Simulated Annealing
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
    }, 85);
    return () => clearTimeout(timer);
  }, [saPlaying, saCursor, saSteps, onApplyBits]);

  // QAOA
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

  // Tunneling toy
  const [barrierWidth, setBarrierWidth] = useState(0.25);
  const [barrierHeight, setBarrierHeight] = useState(0.8);
  const [annealProgress, setAnnealProgress] = useState(0.55);

  const tunnelingScore = Math.exp(-3.4 * barrierWidth * Math.sqrt(barrierHeight));
  const thermalScore = Math.exp(-3.4 * barrierHeight);

  const [copied, setCopied] = useState(false);
  const [codeFramework, setCodeFramework] = useState<'qiskit' | 'dimod'>('qiskit');
  const pythonCode = useMemo(
    () =>
      codeFramework === 'qiskit'
        ? generateQiskitSnippet(problem, qaoaDepth)
        : generatePythonSnippet(problem),
    [codeFramework, problem, qaoaDepth]
  );

  const handleCopyPython = () => {
    navigator.clipboard?.writeText(pythonCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Minimal underline tab bar */}
      <div className="flex flex-wrap gap-5 border-b border-[#e4e2dc]">
        {(
          [
            { id: 'qaoa', label: 'QAOA Simulator' },
            { id: 'annealing', label: 'Simulated Annealing' },
            { id: 'tunneling', label: 'Quantum Tunneling' },
            { id: 'python', label: 'Code (Qiskit / dimod)' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`pb-2 text-xs font-medium border-b-2 -mb-px transition-colors ${
              tab === t.id
                ? 'border-stone-900 text-stone-900'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* QAOA */}
      {tab === 'qaoa' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600">
                Expectation landscape <MathBlock tex="\langle E(\gamma, \beta) \rangle" />
              </span>
              <button
                type="button"
                onClick={() => {
                  setGamma1(Number(landscape.bestProbGamma.toFixed(3)));
                  setBeta1(Number(landscape.bestProbBeta.toFixed(3)));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2541b2]/30 bg-[#2541b2]/5 text-[#2541b2] text-[11px] font-medium hover:bg-[#2541b2]/10"
              >
                <Sparkles className="w-3 h-3" /> Snap to Best (γ, β)
              </button>
            </div>

            <QaoaHeatmapCanvas
              landscape={landscape}
              gamma1={gamma1}
              beta1={beta1}
              onPick={(g, b) => {
                setGamma1(g);
                setBeta1(b);
              }}
            />

            <div className="flex justify-between text-[10px] font-mono text-stone-400">
              <span>γ = 0</span>
              <span>Drag across landscape (blue = low energy)</span>
              <span>γ = π</span>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-3 border border-[#e4e2dc] rounded-md bg-[#faf9f6] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-stone-800">Angles</span>
              <div className="inline-flex rounded border border-[#e4e2dc] bg-white p-0.5 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setQaoaDepth(1)}
                  className={`px-2 py-0.5 rounded-xs ${
                    qaoaDepth === 1 ? 'bg-stone-900 text-white' : 'text-stone-500'
                  }`}
                >
                  p=1
                </button>
                <button
                  type="button"
                  onClick={() => setQaoaDepth(2)}
                  className={`px-2 py-0.5 rounded-xs ${
                    qaoaDepth === 2 ? 'bg-stone-900 text-white' : 'text-stone-500'
                  }`}
                >
                  p=2
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between text-stone-600">
                <span>Cost γ₁</span>
                <span className="font-mono tabular-nums text-stone-900">{gamma1.toFixed(2)} rad</span>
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
              <div className="flex justify-between text-stone-600">
                <span>Mixer β₁</span>
                <span className="font-mono tabular-nums text-stone-900">{beta1.toFixed(2)} rad</span>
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
                  <div className="flex justify-between text-stone-600">
                    <span>Cost γ₂</span>
                    <span className="font-mono tabular-nums text-stone-900">{gamma2.toFixed(2)} rad</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.PI}
                    step={0.001}
                    value={gamma2}
                    onChange={(e) => setGamma2(parseFloat(e.target.value))}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between text-stone-600">
                    <span>Mixer β₂</span>
                    <span className="font-mono tabular-nums text-stone-900">{beta2.toFixed(2)} rad</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.PI / 2}
                    step={0.001}
                    value={beta2}
                    onChange={(e) => setBeta2(parseFloat(e.target.value))}
                  />
                </label>
              </>
            )}

            <div className="border-t border-[#e4e2dc] pt-2.5 flex flex-col gap-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">Expected ⟨H⟩</span>
                <span className="font-mono tabular-nums font-semibold text-stone-900">
                  {qaoaResult.expectedEnergy.toFixed(2)} / {spectrum.minEnergy}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Ground-state prob</span>
                <span className="font-mono tabular-nums font-semibold text-[#2541b2]">
                  {(qaoaResult.groundStateProb * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-stone-500">Peak state</span>
                <button
                  type="button"
                  onClick={() => {
                    const entry = spectrum.entries.find(
                      (e) => e.bitstring === qaoaResult.mostLikelyBitstring
                    );
                    if (entry) onApplyBits(entry.bits);
                  }}
                  className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#2541b2]/10 text-[#2541b2] hover:bg-[#2541b2]/15"
                >
                  |{qaoaResult.mostLikelyBitstring}⟩ ({(qaoaResult.mostLikelyProb * 100).toFixed(1)}%)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Simulated Annealing */}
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-stone-900 text-white text-xs font-medium hover:bg-stone-800"
              >
                <Play className="w-3 h-3" />
                {saPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fresh = runSimulatedAnnealing(problem, { steps: 60 });
                  setSaSteps(fresh);
                  setSaCursor(0);
                  setSaPlaying(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#e4e2dc] bg-white text-stone-700 text-xs hover:bg-stone-50"
              >
                <RotateCcw className="w-3 h-3" /> Re-anneal
              </button>
            </div>
            <div className="text-xs font-mono tabular-nums text-stone-600">
              step {saCursor}/{saSteps.length - 1} · T={saSteps[saCursor]?.temperature.toFixed(2)} ·
              E={saSteps[saCursor]?.energy} (best {saSteps[saCursor]?.bestEnergy})
            </div>
          </div>

          <div className="rounded-md border border-[#e4e2dc] bg-white p-3">
            <svg viewBox="0 0 420 110" className="w-full h-28">
              <line
                x1={0}
                y1={96}
                x2={420}
                y2={96}
                stroke="#0d6e6e"
                strokeDasharray="3,3"
                strokeWidth={1}
              />
              <polyline
                fill="none"
                stroke="#b91c1c"
                strokeWidth={1.75}
                points={saSteps
                  .map((s, idx) => {
                    const x = (idx / Math.max(1, saSteps.length - 1)) * 410 + 5;
                    const range = Math.max(1, spectrum.maxEnergy - spectrum.minEnergy);
                    const y = 96 - ((s.energy - spectrum.minEnergy) / range) * 82;
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />
              {saSteps[saCursor] && (
                <circle
                  cx={(saCursor / Math.max(1, saSteps.length - 1)) * 410 + 5}
                  cy={
                    96 -
                    ((saSteps[saCursor].energy - spectrum.minEnergy) /
                      Math.max(1, spectrum.maxEnergy - spectrum.minEnergy)) *
                      82
                  }
                  r={4}
                  fill="#141413"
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
        </div>
      )}

      {/* Tunneling vs Thermal */}
      {tab === 'tunneling' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-7 rounded-md border border-[#e4e2dc] bg-white p-3">
            <svg viewBox="0 0 360 150" className="w-full h-40">
              {(() => {
                const pts: string[] = [];
                const bw = 12 + barrierWidth * 58;
                const bh = 25 + barrierHeight * 75;
                for (let x = 10; x <= 350; x += 4) {
                  const leftWell = -45 * Math.exp(-Math.pow((x - 95) / 36, 2));
                  const rightWell = -62 * Math.exp(-Math.pow((x - 265) / 36, 2));
                  const barrier = bh * Math.exp(-Math.pow((x - 180) / bw, 2));
                  const y = 95 + leftWell + rightWell + barrier;
                  pts.push(`${x},${Math.min(138, Math.max(12, y))}`);
                }
                const fillPts = `10,142 ${pts.join(' ')} 350,142`;
                return (
                  <>
                    <polygon points={fillPts} fill="#f5f4f0" />
                    <polyline fill="none" stroke="#141413" strokeWidth={2} points={pts.join(' ')} />
                  </>
                );
              })()}

              <circle
                cx={95 + (thermalScore > 0.35 ? annealProgress * 170 : Math.sin(annealProgress * 12) * 8)}
                cy={thermalScore > 0.35 ? 114 : 107}
                r={6}
                fill="#b91c1c"
              />
              <ellipse
                cx={95 + annealProgress * 170}
                cy={118}
                rx={16 + (1 - barrierWidth) * 10}
                ry={7}
                fill="#2541b2"
                opacity={0.28 + 0.55 * tunnelingScore}
              />
              <text x={95} y={145} textAnchor="middle" className="text-[9px] font-mono fill-stone-400">
                local trap
              </text>
              <text x={265} y={145} textAnchor="middle" className="text-[9px] font-mono fill-[#0d6e6e]">
                global min
              </text>
            </svg>
            <div className="flex justify-between text-[11px] text-stone-500 px-1 pt-1">
              <span className="text-[#b91c1c]">● Thermal walker</span>
              <span className="text-[#2541b2]">⬬ Quantum wavepacket</span>
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col gap-3 border border-[#e4e2dc] rounded-md bg-[#faf9f6] p-3.5 text-xs">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-stone-600">
                <span>Barrier height</span>
                <span className="font-mono tabular-nums">{(barrierHeight * 10).toFixed(1)}</span>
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
              <div className="flex justify-between text-stone-600">
                <span>Barrier width</span>
                <span className="font-mono tabular-nums">{(barrierWidth * 10).toFixed(1)}</span>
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
              <div className="flex justify-between text-stone-600">
                <span>Schedule s</span>
                <span className="font-mono tabular-nums">{annealProgress.toFixed(2)}</span>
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

            <div className="border-t border-[#e4e2dc] pt-2 flex justify-between text-[11px] font-mono tabular-nums">
              <span className="text-[#b91c1c]">Thermal {(thermalScore * 100).toFixed(1)}%</span>
              <span className="text-[#2541b2]">Tunneling {(tunnelingScore * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Python / Qiskit */}
      {tab === 'python' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
            <div className="inline-flex rounded border border-[#e4e2dc] bg-[#faf9f6] p-0.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setCodeFramework('qiskit')}
                className={`px-2.5 py-0.5 rounded-xs ${
                  codeFramework === 'qiskit'
                    ? 'bg-white text-stone-900 shadow-2xs font-medium'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Qiskit (QAOA)
              </button>
              <button
                type="button"
                onClick={() => setCodeFramework('dimod')}
                className={`px-2.5 py-0.5 rounded-xs ${
                  codeFramework === 'dimod'
                    ? 'bg-white text-stone-900 shadow-2xs font-medium'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                dimod (Annealing)
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopyPython}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#e4e2dc] bg-white hover:bg-stone-50 text-stone-700"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#0d6e6e]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="rounded-md border border-[#e4e2dc] bg-[#161615] text-stone-100 p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
            {pythonCode}
          </pre>
        </div>
      )}
    </div>
  );
}
