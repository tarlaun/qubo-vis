import { useState } from 'react';
import { Plus, Trash2, AlertTriangle, CheckCircle2, ArrowUp, ArrowDown } from 'lucide-react';
import { QuboProblem, QuboSpectrum, quboToIsing } from '../engine/qubo';
import { DomainKind, PARTY_EDGES, GraphNodePos } from '../engine/presets';
import { MathBlock } from './MathBlock';

interface DomainCanvasProps {
  domain: DomainKind;
  problem: QuboProblem;
  spectrum: QuboSpectrum;
  bits: number[];
  onToggleBit: (index: number) => void;
  hoveredPair: [number, number] | null;
  onHoverPair: (pair: [number, number] | null) => void;
  viewAsIsing: boolean;
  onToggleViewAsIsing: () => void;
  // Cardinality controls
  penalty?: number;
  onPenaltyChange?: (p: number) => void;
  targetK?: number;
  baseLinearWeights?: number[];
  // Custom sandbox controls
  customPositions?: GraphNodePos[];
  onCustomChange?: (nextProblem: QuboProblem, nextPositions: GraphNodePos[], nextBits: number[]) => void;
}

export function DomainCanvas({
  domain,
  problem,
  spectrum,
  bits,
  onToggleBit,
  hoveredPair,
  onHoverPair,
  viewAsIsing,
  onToggleViewAsIsing,
  penalty = 3,
  onPenaltyChange,
  targetK = 2,
  baseLinearWeights = [-2, -3, -5, -4],
  customPositions = [],
  onCustomChange,
}: DomainCanvasProps) {
  const [selectedSource, setSelectedSource] = useState<number | null>(null);
  const ising = quboToIsing(problem);

  // Check if any infeasible state beats or ties the best feasible state
  const bestFeasibleEnergy =
    spectrum.feasibleGroundStates.length > 0
      ? spectrum.feasibleGroundStates[0].energy
      : spectrum.minEnergy;
  const constraintBroken = spectrum.minEnergy < bestFeasibleEnergy - 1e-6;
  const constraintTied =
    !constraintBroken && spectrum.groundStates.some((g) => !g.feasible);
  const illegalGround = spectrum.groundStates.find((g) => !g.feasible);

  if (domain === 'cardinality') {
    const selectedCount = bits.reduce((a, b) => a + b, 0);
    const isValid = selectedCount === targetK;

    return (
      <div className="flex flex-col gap-4">
        {/* Top bar: Constraint Meter + Penalty Slider */}
        <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-3.5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium text-stone-700">
              Active Servers:{' '}
              <span
                className={`font-mono font-bold px-1.5 py-0.5 rounded ${
                  isValid ? 'bg-teal-100 text-teal-900' : 'bg-rose-100 text-rose-900'
                }`}
              >
                {selectedCount} / {targetK}
              </span>
            </div>
            <div className="text-xs text-stone-600">
              Penalty term: <MathBlock tex={`P(\\sum x_i - ${targetK})^2`} /> ={' '}
              <span className="font-mono font-semibold text-stone-900">
                {penalty * Math.pow(selectedCount - targetK, 2)}
              </span>
            </div>
          </div>

          {onPenaltyChange && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="penalty-slider" className="font-medium text-stone-700">
                  Penalty Weight <MathBlock tex="P" /> ={' '}
                  <span className="font-mono font-bold text-teal-800">{penalty.toFixed(1)}</span>
                </label>
                <span className="text-[11px] text-stone-500">Try dragging P down to 1.0!</span>
              </div>
              <input
                id="penalty-slider"
                type="range"
                min={0}
                max={8}
                step={0.5}
                value={penalty}
                onChange={(e) => onPenaltyChange(parseFloat(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>
          )}

          {/* Diagnostic alert */}
          {constraintBroken ? (
            <div className="flex items-start gap-2 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div>
                <strong>Constraint Cheat Detected!</strong> Because <MathBlock tex="P" /> is too small (
                <span className="font-mono">{penalty}</span>), an illegal state (e.g.{' '}
                <span className="font-mono">{illegalGround?.bitstring}</span> with{' '}
                {illegalGround?.hammingWeight} servers) has lower energy (
                <span className="font-mono">{spectrum.minEnergy}</span>) than the best legal 2-server solution (
                <span className="font-mono">{bestFeasibleEnergy}</span>). Raise <MathBlock tex="P > 3" />!
              </div>
            </div>
          ) : constraintTied ? (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <strong>Tie with Illegal State!</strong> At <MathBlock tex={`P = ${penalty}`} />, the illegal state{' '}
                <span className="font-mono">{illegalGround?.bitstring}</span> ({illegalGround?.hammingWeight} servers) ties the legal optimum at energy{' '}
                <span className="font-mono">{spectrum.minEnergy}</span>. Raise <MathBlock tex="P > 3" /> to break the tie!
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-md border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-900">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-700" />
              <div>
                <strong>Penalty Calibrated:</strong> Every ground state (
                <span className="font-mono">{spectrum.groundStates[0]?.bitstring}</span>, energy{' '}
                <span className="font-mono">{spectrum.minEnergy}</span>) strictly satisfies{' '}
                <MathBlock tex={`\\sum x_i = ${targetK}`} />.
              </div>
            </div>
          )}
        </div>

        {/* Interactive Server Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {problem.labels.map((lbl, idx) => {
            const on = bits[idx] === 1;
            const isHovered =
              hoveredPair && (hoveredPair[0] === idx || hoveredPair[1] === idx);
            const shortName = lbl.split(' (')[0];
            const reward = baseLinearWeights[idx] ?? problem.Q[idx][idx];

            return (
              <button
                key={lbl}
                type="button"
                onClick={() => onToggleBit(idx)}
                onMouseEnter={() => onHoverPair([idx, idx])}
                onMouseLeave={() => onHoverPair(null)}
                className={`p-3 rounded-lg border text-left transition-all flex flex-col gap-1.5 ${
                  on
                    ? 'border-teal-700 bg-teal-50/90 shadow-sm'
                    : 'border-stone-200 bg-white hover:border-stone-300'
                } ${isHovered ? 'ring-2 ring-stone-900' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-800">{shortName}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                      on ? 'bg-teal-700 text-white' : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    x{idx + 1}={bits[idx]}
                  </span>
                </div>
                <div className="text-[11px] text-stone-500">
                  Value: <span className="font-mono text-stone-800">{reward}</span>
                </div>
                <div className="text-[10px] text-stone-400 mt-auto">
                  Click to {on ? 'shut down' : 'activate'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Graph-based views: maxcut, ising, custom
  const positions: GraphNodePos[] =
    domain === 'custom'
      ? customPositions
      : domain === 'maxcut'
      ? [
          { x: 135, y: 65 },
          { x: 295, y: 65 },
          { x: 85, y: 195 },
          { x: 225, y: 165 },
          { x: 335, y: 215 },
        ]
      : [
          { x: 145, y: 65 },
          { x: 85, y: 195 },
          { x: 210, y: 195 },
          { x: 325, y: 130 },
        ];

  const edges: Array<{ u: number; v: number; qVal: number; jVal: number; cutWeight?: number }> = [];
  for (let i = 0; i < problem.n; i++) {
    for (let j = i + 1; j < problem.n; j++) {
      const qVal = problem.Q[i][j];
      const jVal = ising.J[i][j];
      if (Math.abs(qVal) > 1e-6) {
        const partyEdge =
          domain === 'maxcut'
            ? PARTY_EDGES.find((e) => (e.u === i && e.v === j) || (e.u === j && e.v === i))
            : undefined;
        edges.push({ u: i, v: j, qVal, jVal, cutWeight: partyEdge?.weight });
      }
    }
  }

  const handleNodeClick = (idx: number) => {
    if (domain === 'custom' && selectedSource !== null) {
      if (selectedSource === idx) {
        setSelectedSource(null);
        return;
      }
      // Toggle or cycle quadratic edge weight between selectedSource and idx
      const a = Math.min(selectedSource, idx);
      const b = Math.max(selectedSource, idx);
      const nextQ = problem.Q.map((row) => [...row]);
      const curr = nextQ[a][b];
      // Cycle: 0 -> +4 -> -4 -> +2 -> 0
      const nextVal = curr === 0 ? 4 : curr === 4 ? -4 : curr === -4 ? 2 : 0;
      nextQ[a][b] = nextVal;
      onCustomChange?.({ ...problem, Q: nextQ }, customPositions, bits);
      setSelectedSource(null);
      return;
    }
    onToggleBit(idx);
  };

  const addCustomNode = () => {
    if (domain !== 'custom' || problem.n >= 6 || !onCustomChange) return;
    const n = problem.n + 1;
    const nextQ = Array.from({ length: n }, (_, r) =>
      Array.from({ length: n }, (__, c) => (r < problem.n && c < problem.n ? problem.Q[r][c] : 0))
    );
    nextQ[n - 1][n - 1] = -1;
    const angle = ((n - 1) / 6) * Math.PI * 2;
    const nextPos = [
      ...customPositions,
      { x: 210 + Math.cos(angle) * 95, y: 135 + Math.sin(angle) * 75 },
    ];
    onCustomChange(
      {
        ...problem,
        n,
        labels: [...problem.labels, `Var ${n}`],
        Q: nextQ,
      },
      nextPos,
      [...bits, 0]
    );
  };

  const removeCustomNode = () => {
    if (domain !== 'custom' || problem.n <= 2 || !onCustomChange) return;
    const n = problem.n - 1;
    const nextQ = problem.Q.slice(0, n).map((row) => row.slice(0, n));
    onCustomChange(
      {
        ...problem,
        n,
        labels: problem.labels.slice(0, n),
        Q: nextQ,
      },
      customPositions.slice(0, n),
      bits.slice(0, n)
    );
    setSelectedSource(null);
  };

  const cutCount =
    domain === 'maxcut'
      ? edges.filter((e) => bits[e.u] !== bits[e.v]).length
      : 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleViewAsIsing}
            className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
              viewAsIsing
                ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
            }`}
          >
            {viewAsIsing ? 'Showing: Ising Spins (↑ / ↓)' : 'Showing: Binary Bits (0 / 1)'}
          </button>
          {domain === 'maxcut' && (
            <span className="text-stone-600">
              Rivalries separated:{' '}
              <strong className="font-mono text-teal-800">
                {cutCount}/{edges.length}
              </strong>
            </span>
          )}
        </div>

        {domain === 'custom' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={addCustomNode}
              disabled={problem.n >= 6}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" /> Node
            </button>
            <button
              type="button"
              onClick={removeCustomNode}
              disabled={problem.n <= 2}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Pop
            </button>
          </div>
        )}
      </div>

      {/* Interactive SVG Graph */}
      <div className="relative rounded-lg border border-stone-200 bg-white overflow-hidden">
        <svg viewBox="0 0 420 270" className="w-full h-64 select-none">
          {/* Subtle editorial grid dots */}
          <defs>
            <pattern id="dotgrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="0.8" fill="#e7e5e4" />
            </pattern>
          </defs>
          <rect width="420" height="270" fill="url(#dotgrid)" />

          {/* Edges */}
          {edges.map(({ u, v, qVal, jVal, cutWeight }) => {
            const p1 = positions[u];
            const p2 = positions[v];
            if (!p1 || !p2) return null;

            const isCut = bits[u] !== bits[v];
            const isHighlighted =
              hoveredPair &&
              ((hoveredPair[0] === u && hoveredPair[1] === v) ||
                (hoveredPair[0] === v && hoveredPair[1] === u));

            // Color semantics
            let stroke = '#a8a29e';
            if (domain === 'maxcut') {
              stroke = isCut ? '#0f766e' : '#e11d48';
            } else if (viewAsIsing) {
              // J > 0 antiferromagnetic (prefers opposite); J < 0 ferromagnetic (prefers same)
              const satisfied = jVal > 0 ? isCut : !isCut;
              stroke = satisfied ? '#0f766e' : '#e11d48';
            } else {
              stroke = qVal > 0 ? '#d97706' : '#0f766e';
            }

            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;

            return (
              <g
                key={`edge-${u}-${v}`}
                onMouseEnter={() => onHoverPair([u, v])}
                onMouseLeave={() => onHoverPair(null)}
                className="cursor-pointer"
              >
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={stroke}
                  strokeWidth={isHighlighted ? 5 : 2.8}
                  strokeDasharray={domain === 'maxcut' && !isCut ? '5,4' : undefined}
                  opacity={isHighlighted ? 1 : 0.85}
                />
                <rect
                  x={mx - 20}
                  y={my - 10}
                  width={40}
                  height={20}
                  rx={5}
                  fill="#ffffff"
                  stroke={stroke}
                  strokeWidth={1}
                />
                <text
                  x={mx}
                  y={my + 4}
                  textAnchor="middle"
                  className="text-[10px] font-mono font-semibold fill-stone-800"
                >
                  {viewAsIsing
                    ? `J=${jVal > 0 ? '+' : ''}${jVal}`
                    : domain === 'maxcut' && cutWeight
                    ? isCut
                      ? `-${cutWeight}`
                      : 'conflict'
                    : `Q=${qVal > 0 ? '+' : ''}${qVal}`}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {problem.labels.map((lbl, idx) => {
            const pos = positions[idx];
            if (!pos) return null;
            const bit = bits[idx];
            const spin = bit === 0 ? 1 : -1;
            const isHighlighted =
              hoveredPair && (hoveredPair[0] === idx || hoveredPair[1] === idx);
            const isSource = selectedSource === idx;

            return (
              <g
                key={`node-${idx}`}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => handleNodeClick(idx)}
                onMouseEnter={() => onHoverPair([idx, idx])}
                onMouseLeave={() => onHoverPair(null)}
                className="cursor-pointer"
              >
                {(isHighlighted || isSource) && (
                  <circle
                    r={30}
                    fill="none"
                    stroke={isSource ? '#4f46e5' : '#1c1917'}
                    strokeWidth={2.5}
                    strokeDasharray={isSource ? '4,3' : undefined}
                  />
                )}
                <circle
                  r={24}
                  fill={bit === 1 ? '#fef3c7' : '#f0fdfa'}
                  stroke={bit === 1 ? '#b45309' : '#0f766e'}
                  strokeWidth={2.2}
                />
                <text
                  y={-3}
                  textAnchor="middle"
                  className="text-[11px] font-semibold fill-stone-900"
                >
                  {lbl}
                </text>
                <text
                  y={12}
                  textAnchor="middle"
                  className="text-[11px] font-mono font-bold fill-stone-700"
                >
                  {viewAsIsing ? (spin > 0 ? 's=+1 ↑' : 's=-1 ↓') : `x=${bit}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom caption / custom sandbox controls */}
      {domain === 'custom' ? (
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 flex flex-col gap-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-stone-700">
            <span>
              <strong>Builder Mode:</strong> Click a node to flip its bit, or pick two nodes to link:
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              {problem.labels.map((lbl, idx) => (
                <button
                  key={`link-${idx}`}
                  type="button"
                  onClick={() => setSelectedSource(selectedSource === idx ? null : idx)}
                  className={`px-2 py-0.5 rounded border text-[11px] font-mono ${
                    selectedSource === idx
                      ? 'bg-indigo-600 text-white border-indigo-700'
                      : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {selectedSource === null
                    ? `Link ${lbl}`
                    : selectedSource === idx
                    ? `Cancel`
                    : `↔ ${lbl}`}
                </button>
              ))}
            </div>
          </div>
          {selectedSource !== null && (
            <div className="text-[11px] text-indigo-700">
              Now click any second node on the graph to cycle its quadratic coupling with{' '}
              <strong>{problem.labels[selectedSource]}</strong> (0 → +4 → -4 → +2 → 0).
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {problem.labels.map((lbl, idx) => (
              <label key={`bias-${idx}`} className="flex items-center justify-between gap-2 bg-white px-2 py-1 rounded border border-stone-200">
                <span className="font-mono text-[11px] text-stone-600">{lbl} bias</span>
                <input
                  type="number"
                  step={1}
                  min={-9}
                  max={9}
                  value={problem.Q[idx][idx]}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    const nextQ = problem.Q.map((row) => [...row]);
                    nextQ[idx][idx] = val;
                    onCustomChange?.({ ...problem, Q: nextQ }, customPositions, bits);
                  }}
                  className="w-12 text-right font-mono text-xs border border-stone-200 rounded px-1 py-0.5"
                />
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
          <span>
            Click any node to flip between{' '}
            {viewAsIsing ? (
              <span className="inline-flex items-center gap-1 font-mono text-stone-700">
                <ArrowUp className="w-3 h-3 inline" /> s=+1 and <ArrowDown className="w-3 h-3 inline" /> s=-1
              </span>
            ) : (
              <span className="font-mono text-stone-700">x=0 and x=1</span>
            )}
            .
          </span>
          {domain === 'maxcut' && (
            <span>Green solid edges = cut (happy rivals); Red dashed = same table (conflict).</span>
          )}
          {domain === 'ising' && (
            <span>Notice: in a frustrated triangle with +J bonds, at least one bond stays red!</span>
          )}
        </div>
      )}
    </div>
  );
}
