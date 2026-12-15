import { useState } from 'react';
import { QuboProblem, QuboSpectrum, quboToIsing, formatQuboPolynomial } from '../engine/qubo';
import { DomainKind, PartyEdge, GraphNodePos } from '../engine/presets';
import { parseQuboFormula } from '../engine/parser';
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
  // Max-Cut editable edges
  partyEdges?: PartyEdge[];
  onPartyEdgesChange?: (edges: PartyEdge[]) => void;
  // Cardinality editable controls
  serverCosts?: number[];
  onServerCostsChange?: (costs: number[]) => void;
  targetK?: number;
  onTargetKChange?: (k: number) => void;
  penalty?: number;
  onPenaltyChange?: (p: number) => void;
  // Formula Studio controls
  formulaText?: string;
  onFormulaChange?: (text: string, parsedProblem?: QuboProblem) => void;
  formulaError?: string | null;
}

const FORMULA_TEMPLATES = [
  {
    label: 'Server Cost (k=2)',
    expr: '2*x1 + 3*x2 + 5*x3 + 4*x4 + 4*(x1 + x2 + x3 + x4 - 2)^2',
  },
  {
    label: '3-Node Max-Cut',
    expr: '-(x1 - x2)^2 - (x2 - x3)^2 - (x1 - x3)^2',
  },
  {
    label: 'One-Hot (pick 1)',
    expr: '5*(x1 + x2 + x3 - 1)^2 - x2',
  },
  {
    label: 'At Most One',
    expr: '-3*x1 - 2*x2 + 6*x1*x2',
  },
];

function circularPositions(n: number): GraphNodePos[] {
  const cx = 210;
  const cy = 128;
  const rx = n <= 3 ? 95 : 120;
  const ry = n <= 3 ? 72 : 82;
  return Array.from({ length: n }, (_, i) => {
    const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return {
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    };
  });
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
  partyEdges = [],
  onPartyEdgesChange,
  serverCosts = [2, 3, 5, 4],
  onServerCostsChange,
  targetK = 2,
  onTargetKChange,
  penalty = 4,
  onPenaltyChange,
  formulaText = '',
  onFormulaChange,
  formulaError,
}: DomainCanvasProps) {
  const ising = quboToIsing(problem);
  const simplifiedQuboStr = formatQuboPolynomial(problem).replace(/_/g, '');
  const [localFormula, setLocalFormula] = useState(formulaText);
  const [lastPropFormula, setLastPropFormula] = useState(formulaText);
  if (formulaText !== lastPropFormula) {
    setLastPropFormula(formulaText);
    setLocalFormula(formulaText);
  }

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
    const activeCost = serverCosts.reduce((s, c, i) => s + (bits[i] ? c : 0), 0);
    const penaltyVal = penalty * Math.pow(selectedCount - targetK, 2);

    return (
      <div className="flex flex-col gap-4">
        {/* Editable Server Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {serverCosts.map((cost, idx) => {
            const on = bits[idx] === 1;
            const isHovered =
              hoveredPair && (hoveredPair[0] === idx || hoveredPair[1] === idx);

            return (
              <div
                key={idx}
                onMouseEnter={() => onHoverPair([idx, idx])}
                onMouseLeave={() => onHoverPair(null)}
                className={`rounded-md border p-3 transition-colors flex flex-col gap-2 ${
                  on
                    ? 'border-[#0d6e6e] bg-[#f2f8f8]'
                    : 'border-[#e4e2dc] bg-white'
                } ${isHovered ? 'ring-1 ring-stone-900' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-stone-800">
                    Server {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleBit(idx)}
                    className={`px-2 py-0.5 rounded-sm font-mono text-[11px] font-semibold transition-colors ${
                      on
                        ? 'bg-[#0d6e6e] text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    x{idx + 1}={bits[idx]}
                  </button>
                </div>

                <label className="flex items-center justify-between text-[11px] text-stone-500">
                  <span>Cost/hr</span>
                  <span className="inline-flex items-center gap-0.5 font-mono text-stone-900">
                    $
                    <input
                      type="number"
                      min={0}
                      max={20}
                      step={1}
                      value={cost}
                      onChange={(e) => {
                        const next = [...serverCosts];
                        next[idx] = Math.max(0, Number(e.target.value) || 0);
                        onServerCostsChange?.(next);
                      }}
                      className="w-10 text-right border-b border-stone-300 bg-transparent focus:border-stone-900 focus:outline-none tabular-nums"
                    />
                  </span>
                </label>
              </div>
            );
          })}
        </div>

        {/* Rule Controls: Target k & Penalty P */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center rounded-md border border-[#e4e2dc] bg-[#faf9f6] px-3.5 py-3">
          <div className="sm:col-span-5 flex items-center justify-between sm:justify-start gap-3">
            <span className="text-xs text-stone-600">Required servers k</span>
            <div className="inline-flex rounded border border-[#e4e2dc] bg-white p-0.5 font-mono text-xs">
              {[1, 2, 3].map((kVal) => (
                <button
                  key={kVal}
                  type="button"
                  onClick={() => onTargetKChange?.(kVal)}
                  className={`px-2.5 py-0.5 rounded-xs ${
                    targetK === kVal
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {kVal}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-7 flex flex-col gap-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600">
                Penalty weight <MathBlock tex="P" />
              </span>
              <span className="font-mono tabular-nums font-semibold text-stone-900">
                {penalty.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              step={0.5}
              value={penalty}
              onChange={(e) => onPenaltyChange?.(parseFloat(e.target.value))}
              className="w-full cursor-pointer"
            />
          </div>
        </div>

        {/* Step-by-Step Formulation Breakdown */}
        <div className="rounded-md border border-[#e4e2dc] bg-white px-3.5 py-3 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between text-[11px] font-mono text-stone-400 uppercase tracking-wider">
            <span>How this builds Q</span>
            <span className="tabular-nums text-stone-600 normal-case">
              cost ${activeCost} + penalty {penaltyVal} = E {activeCost + penaltyVal}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-1.5 font-mono text-[11px] text-stone-700 overflow-x-auto">
            <div>
              <span className="text-stone-400 mr-2">1. Objective:</span>
              {serverCosts.map((c, i) => `${i > 0 ? '+ ' : ''}${c}x${i + 1}`).join(' ')}
            </div>
            <div>
              <span className="text-stone-400 mr-2">2. Penalty:  </span>
              + {penalty}·(x1 + x2 + x3 + x4 − {targetK})²
            </div>
            <div className="text-stone-800">
              <span className="text-stone-400 mr-2">3. Expand:   </span>
              diagonal Qᵢᵢ = cᵢ + P(1−2k) = cᵢ {penalty * (1 - 2 * targetK) >= 0 ? '+' : '−'}{' '}
              {Math.abs(penalty * (1 - 2 * targetK))} · pairs Qᵢⱼ = +{2 * penalty}
            </div>
            <div className="text-stone-900 font-medium">
              <span className="text-stone-400 mr-2 font-normal">4. Simplified:</span>
              E(x) = {simplifiedQuboStr}
            </div>
          </div>

          {/* Minimal 1-line status */}
          <div className="flex items-center gap-2 pt-1.5 border-t border-stone-100 text-[11px]">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                constraintBroken
                  ? 'bg-[#b91c1c]'
                  : constraintTied
                  ? 'bg-amber-600'
                  : 'bg-[#0d6e6e]'
              }`}
            />
            {constraintBroken ? (
              <span className="text-[#7f1d1d]">
                P={penalty} is too small: illegal state{' '}
                <span className="font-mono">{illegalGround?.bitstring}</span> (
                {illegalGround?.hammingWeight} server
                {illegalGround?.hammingWeight === 1 ? '' : 's'}, E={spectrum.minEnergy}) beats legal
                minimum (E={bestFeasibleEnergy}).
              </span>
            ) : constraintTied ? (
              <span className="text-amber-900">
                Tie at P={penalty}: illegal state{' '}
                <span className="font-mono">{illegalGround?.bitstring}</span> ties legal
                minimum (E={spectrum.minEnergy}). Raise P slightly.
              </span>
            ) : (
              <span className="text-stone-600">
                Valid: cheapest legal {targetK}-server subset{' '}
                <span className="font-mono text-stone-900">
                  {spectrum.groundStates[0]?.bitstring}
                </span>{' '}
                uniquely achieves E={spectrum.minEnergy}.
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Formula Studio + Graph views (maxcut, ising, custom)
  const positions: GraphNodePos[] =
    domain === 'custom'
      ? circularPositions(problem.n)
      : domain === 'maxcut'
      ? [
          { x: 135, y: 65 },
          { x: 295, y: 65 },
          { x: 85, y: 185 },
          { x: 225, y: 158 },
          { x: 335, y: 208 },
        ]
      : [
          { x: 145, y: 65 },
          { x: 85, y: 185 },
          { x: 210, y: 185 },
          { x: 325, y: 126 },
        ];

  const edges: Array<{ u: number; v: number; qVal: number; jVal: number; cutWeight?: number }> = [];
  for (let i = 0; i < problem.n; i++) {
    for (let j = i + 1; j < problem.n; j++) {
      const qVal = problem.Q[i][j];
      const jVal = ising.J[i][j];
      if (Math.abs(qVal) > 1e-6) {
        const partyEdge =
          domain === 'maxcut'
            ? partyEdges.find((e) => (e.u === i && e.v === j) || (e.u === j && e.v === i))
            : undefined;
        edges.push({ u: i, v: j, qVal, jVal, cutWeight: partyEdge?.weight });
      }
    }
  }

  const cutScore =
    domain === 'maxcut'
      ? edges.reduce((acc, e) => acc + (bits[e.u] !== bits[e.v] ? e.cutWeight ?? 1 : 0), 0)
      : 0;
  const maxPossibleCut =
    domain === 'maxcut'
      ? edges.reduce((acc, e) => acc + (e.cutWeight ?? 1), 0)
      : 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Formula Studio typed input */}
      {domain === 'custom' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {FORMULA_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setLocalFormula(tpl.expr);
                  const res = parseQuboFormula(tpl.expr);
                  onFormulaChange?.(tpl.expr, res.problem);
                }}
                className="px-2 py-0.5 rounded border border-[#e4e2dc] bg-[#faf9f6] text-[11px] text-stone-700 hover:border-stone-400"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1">
            <input
              type="text"
              value={localFormula}
              onChange={(e) => {
                const txt = e.target.value;
                setLocalFormula(txt);
                const res = parseQuboFormula(txt);
                onFormulaChange?.(txt, res.problem);
              }}
              placeholder="e.g. 2*x1 + 3*x2 + 4*(x1 + x2 - 1)^2"
              spellCheck={false}
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
            />
            {formulaError ? (
              <span className="text-[11px] text-[#b91c1c] font-mono">{formulaError}</span>
            ) : (
              <span className="text-[11px] text-stone-500">
                Supports <span className="font-mono">x1..x8</span>,{' '}
                <span className="font-mono">+ − *</span>, and squaring{' '}
                <span className="font-mono">(...)^2</span> (auto-collapses{' '}
                <MathBlock tex="x_i^2 = x_i" />).
              </span>
            )}
          </div>
        </div>
      )}

      {/* Minimal toolbar */}
      <div className="flex items-center justify-between text-[11px] text-stone-500">
        <button
          type="button"
          onClick={onToggleViewAsIsing}
          className="font-mono underline decoration-stone-300 underline-offset-4 hover:text-stone-900"
        >
          {viewAsIsing ? 'View: Ising spins (±1)' : 'View: binary bits (0/1)'}
        </button>

        {domain === 'maxcut' && (
          <span className="font-mono tabular-nums text-stone-700">
            clash separated: {cutScore} / {maxPossibleCut}
          </span>
        )}
      </div>

      {/* Architectural Graph SVG */}
      <div className="rounded-md border border-[#e4e2dc] bg-white overflow-hidden">
        <svg viewBox="0 0 420 252" className="w-full h-60 select-none">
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
            const dimmed = hoveredPair !== null && !isHighlighted;

            let stroke = '#a8a29e';
            if (domain === 'maxcut') {
              stroke = isCut ? '#0d6e6e' : '#b91c1c';
            } else if (viewAsIsing) {
              const satisfied = jVal > 0 ? isCut : !isCut;
              stroke = satisfied ? '#0d6e6e' : '#b91c1c';
            } else {
              stroke = qVal > 0 ? '#b91c1c' : '#0d6e6e';
            }

            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;

            return (
              <g
                key={`e-${u}-${v}`}
                onMouseEnter={() => onHoverPair([u, v])}
                onMouseLeave={() => onHoverPair(null)}
                onClick={() => {
                  if (domain === 'maxcut' && onPartyEdgesChange) {
                    const next = partyEdges.map((edge) =>
                      (edge.u === u && edge.v === v) || (edge.u === v && edge.v === u)
                        ? { ...edge, weight: (edge.weight % 3) + 1 }
                        : edge
                    );
                    onPartyEdgesChange(next);
                  }
                }}
                opacity={dimmed ? 0.25 : 1}
                className={domain === 'maxcut' ? 'cursor-pointer' : ''}
              >
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={stroke}
                  strokeWidth={isHighlighted ? 3 : 1.75}
                  strokeDasharray={
                    (domain === 'maxcut' || viewAsIsing) &&
                    ((domain === 'maxcut' && !isCut) ||
                      (viewAsIsing && !(jVal > 0 ? isCut : !isCut)))
                      ? '4,3'
                      : undefined
                  }
                />
                <circle cx={mx} cy={my} r={10} fill="#ffffff" stroke={stroke} strokeWidth={1} />
                <text
                  x={mx}
                  y={my + 3.5}
                  textAnchor="middle"
                  className="text-[9.5px] font-mono font-medium fill-stone-800"
                >
                  {viewAsIsing
                    ? `${jVal > 0 ? '+' : ''}${Math.round(jVal * 10) / 10}`
                    : domain === 'maxcut' && cutWeight !== undefined
                    ? `${cutWeight}`
                    : `${qVal > 0 ? '+' : ''}${Math.round(qVal * 10) / 10}`}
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

            return (
              <g
                key={`n-${idx}`}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => onToggleBit(idx)}
                onMouseEnter={() => onHoverPair([idx, idx])}
                onMouseLeave={() => onHoverPair(null)}
                className="cursor-pointer"
              >
                {isHighlighted && (
                  <circle r={27} fill="none" stroke="#141413" strokeWidth={1.25} />
                )}
                <circle
                  r={22}
                  fill={bit === 1 ? '#141413' : '#ffffff'}
                  stroke={bit === 1 ? '#141413' : '#78716c'}
                  strokeWidth={1.5}
                />
                <text
                  y={-2}
                  textAnchor="middle"
                  className={`text-[10.5px] font-medium ${
                    bit === 1 ? 'fill-white' : 'fill-stone-900'
                  }`}
                >
                  {lbl}
                </text>
                <text
                  y={11}
                  textAnchor="middle"
                  className={`text-[10px] font-mono ${
                    bit === 1 ? 'fill-stone-300' : 'fill-stone-500'
                  }`}
                >
                  {viewAsIsing ? (spin > 0 ? '↑ +1' : '↓ −1') : `x=${bit}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="text-[11px] text-stone-500">
        {domain === 'maxcut'
          ? 'Click a guest to move between Table 0 (white) and Table 1 (black). Green = separated; red dashed = same table. Click any clash score to change it.'
          : domain === 'ising'
          ? 'Click any magnet to flip Up (+1) ↔ Down (−1). Green = satisfied; red dashed = frustrated.'
          : 'Click any node to test combinations on your custom QUBO.'}
      </div>

      {/* Step-by-step expansion to simplified QUBO (or Ising) on pages before Formula Studio */}
      {domain !== 'custom' && (
        <div className="rounded-md border border-[#e4e2dc] bg-[#faf9f6] px-3.5 py-2.5 flex flex-col gap-1.5 text-[11px] font-mono text-stone-700 overflow-x-auto">
          <div className="text-[10px] uppercase tracking-wider text-stone-400">
            {domain === 'ising' ? 'QUBO → Ising Expansion' : 'Expansion → Simplified QUBO'}
          </div>

          {domain === 'maxcut' ? (
            <>
              <div>
                <span className="text-stone-400 mr-2">1. Goal:      </span>
                {edges.map((e, idx) => `${idx > 0 ? ' − ' : '−'}${e.cutWeight ?? 1}(x${e.u + 1}−x${e.v + 1})²`).join('')}
              </div>
              <div>
                <span className="text-stone-400 mr-2">2. Identity:  </span>
                −w(xᵢ−xⱼ)² = −w(xᵢ² + xⱼ² − 2xᵢxⱼ) = −wxᵢ − wxⱼ + 2wxᵢxⱼ
              </div>
              <div className="text-stone-900 font-medium">
                <span className="text-stone-400 mr-2 font-normal">3. Simplified:</span>
                E(x) = {simplifiedQuboStr}
              </div>
            </>
          ) : (
            <>
              <div>
                <span className="text-stone-400 mr-2">1. QUBO:      </span>
                E(x) = {simplifiedQuboStr}
              </div>
              <div>
                <span className="text-stone-400 mr-2">2. Substitute:</span>
                xᵢ = (1 − sᵢ)/2,  xᵢxⱼ = (1 − sᵢ − sⱼ + sᵢsⱼ)/4
              </div>
              <div className="text-stone-900 font-medium">
                <span className="text-stone-400 mr-2 font-normal">3. Simplified:</span>
                H(s) = {ising.offset}
                {ising.h
                  .map((hi, i) => (Math.abs(hi) > 1e-6 ? ` ${hi < 0 ? '−' : '+'} ${Math.abs(hi)}s${i + 1}` : ''))
                  .join('')}
                {ising.J.flatMap((row, i) =>
                  row.slice(i + 1).map((Jij, off) =>
                    Math.abs(Jij) > 1e-6
                      ? ` ${Jij < 0 ? '−' : '+'} ${Math.abs(Jij)}s${i + 1}s${i + 1 + off + 1}`
                      : ''
                  )
                ).join('')}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
