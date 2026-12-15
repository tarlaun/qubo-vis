import { useState } from 'react';
import { QuboProblem, quboToIsing } from '../engine/qubo';

interface MatrixHeatmapProps {
  problem: QuboProblem;
  bits: number[];
  mode: 'qubo' | 'ising';
  hoveredPair: [number, number] | null;
  onHoverPair: (pair: [number, number] | null) => void;
  editable?: boolean;
  onEditCell?: (i: number, j: number, value: number) => void;
}

function fmt(v: number): string {
  const c = Math.round(v * 100) / 100;
  if (Math.abs(c) < 1e-6) return '0';
  return c > 0 ? `+${c}` : `${c}`;
}

function cellBgAndText(val: number, maxAbs: number): { backgroundColor: string; color: string } {
  if (Math.abs(val) < 1e-6) {
    return { backgroundColor: '#faf9f6', color: '#a8a29e' };
  }
  const t = Math.min(1, Math.abs(val) / Math.max(1, maxAbs));
  if (val < 0) {
    // Interpolate paper white -> Prussian teal (#0d6e6e)
    const r = Math.round(244 - t * (244 - 13));
    const g = Math.round(249 - t * (249 - 110));
    const b = Math.round(248 - t * (248 - 110));
    return {
      backgroundColor: `rgb(${r},${g},${b})`,
      color: t > 0.55 ? '#ffffff' : '#0f3f3f',
    };
  }
  // Interpolate paper white -> terracotta/vermilion (#b91c1c)
  const r = Math.round(253 - t * (253 - 185));
  const g = Math.round(244 - t * (244 - 28));
  const b = Math.round(242 - t * (242 - 28));
  return {
    backgroundColor: `rgb(${r},${g},${b})`,
    color: t > 0.55 ? '#ffffff' : '#7f1d1d',
  };
}

export function MatrixHeatmap({
  problem,
  bits,
  mode,
  hoveredPair,
  onHoverPair,
  editable = false,
  onEditCell,
}: MatrixHeatmapProps) {
  const { n, Q, labels } = problem;
  const ising = quboToIsing(problem);
  const spins = bits.map((b) => (b === 0 ? 1 : -1));
  const [editingCell, setEditingCell] = useState<[number, number] | null>(null);
  const [draftValue, setDraftValue] = useState('');

  let maxAbs = 1;
  if (mode === 'qubo') {
    for (let i = 0; i < n; i++) {
      for (let j = i; j < n; j++) {
        maxAbs = Math.max(maxAbs, Math.abs(Q[i][j]));
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      maxAbs = Math.max(maxAbs, Math.abs(ising.h[i]));
      for (let j = i + 1; j < n; j++) {
        maxAbs = Math.max(maxAbs, Math.abs(ising.J[i][j]));
      }
    }
  }

  const hoveredReadout = (() => {
    if (!hoveredPair) return null;
    const [i, j] = hoveredPair;
    if (mode === 'qubo') {
      const val = Q[i][j];
      if (i === j) {
        const contrib = bits[i] ? val : 0;
        return `Q[${i + 1},${i + 1}] = ${fmt(val)}  ·  x${i + 1}=${bits[i]}  →  ${fmt(contrib)}`;
      }
      const contrib = bits[i] && bits[j] ? val : 0;
      return `Q[${i + 1},${j + 1}] = ${fmt(val)}  ·  x${i + 1}x${j + 1}=${bits[i] * bits[j]}  →  ${fmt(contrib)}`;
    }
    if (i === j) {
      const val = ising.h[i];
      return `h[${i + 1}] = ${fmt(val)}  ·  s${i + 1}=${spins[i] > 0 ? '+1' : '-1'}  →  ${fmt(val * spins[i])}`;
    }
    const val = ising.J[i][j];
    return `J[${i + 1},${j + 1}] = ${fmt(val)}  ·  s${i + 1}s${j + 1}=${spins[i] * spins[j] > 0 ? '+1' : '-1'}  →  ${fmt(val * spins[i] * spins[j])}`;
  })();

  const commitEdit = (i: number, j: number) => {
    const parsed = parseFloat(draftValue);
    if (!Number.isNaN(parsed) && onEditCell) {
      onEditCell(i, j, parsed);
    }
    setEditingCell(null);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Matrix wrapped in architectural square brackets */}
      <div className="overflow-x-auto py-1">
        <div className="inline-flex items-stretch gap-1.5">
          {/* Left Matrix Bracket */}
          <div className="w-2 border-l-[1.5px] border-t-[1.5px] border-b-[1.5px] border-stone-800 mt-6" />

          <div
            className="inline-grid gap-1"
            style={{
              gridTemplateColumns: `repeat(${n}, minmax(44px, 54px))`,
            }}
          >
            {/* Column Headers */}
            {labels.map((_, j) => (
              <div
                key={`c-${j}`}
                className="text-center font-mono text-[11px] tabular-nums pb-1 text-stone-500"
              >
                {mode === 'qubo' ? (
                  <span>
                    x<sub className="text-[9px]">{j + 1}</sub>={bits[j]}
                  </span>
                ) : (
                  <span>
                    s<sub className="text-[9px]">{j + 1}</sub>={spins[j] > 0 ? '+1' : '−1'}
                  </span>
                )}
              </div>
            ))}

            {/* Matrix Entries */}
            {Array.from({ length: n }).map((_, i) =>
              Array.from({ length: n }).map((__, j) => {
                if (j < i) {
                  return <div key={`blank-${i}-${j}`} className="h-9" />;
                }

                const val =
                  mode === 'qubo' ? Q[i][j] : i === j ? ising.h[i] : ising.J[i][j];
                const isFiring =
                  mode === 'qubo'
                    ? i === j
                      ? bits[i] === 1
                      : bits[i] === 1 && bits[j] === 1
                    : Math.abs(val) > 1e-6;
                const isHovered =
                  hoveredPair &&
                  ((hoveredPair[0] === i && hoveredPair[1] === j) ||
                    (hoveredPair[0] === i && hoveredPair[1] === i && i === j));

                const isEditing =
                  editable &&
                  mode === 'qubo' &&
                  editingCell?.[0] === i &&
                  editingCell?.[1] === j;

                const style = cellBgAndText(val, maxAbs);

                if (isEditing) {
                  return (
                    <input
                      key={`edit-${i}-${j}`}
                      type="number"
                      autoFocus
                      step="0.5"
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      onBlur={() => commitEdit(i, j)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEdit(i, j);
                        if (e.key === 'Escape') setEditingCell(null);
                      }}
                      className="h-9 w-full rounded-sm border border-stone-900 bg-white text-center font-mono text-xs tabular-nums focus:outline-none"
                    />
                  );
                }

                return (
                  <button
                    key={`cell-${i}-${j}`}
                    type="button"
                    onMouseEnter={() => onHoverPair([i, j])}
                    onMouseLeave={() => onHoverPair(null)}
                    onClick={() => {
                      if (editable && mode === 'qubo') {
                        setEditingCell([i, j]);
                        setDraftValue(String(Math.round(val * 100) / 100));
                      }
                    }}
                    style={style}
                    className={`relative h-9 rounded-sm border text-xs font-mono tabular-nums font-medium transition-all flex items-center justify-center ${
                      isHovered
                        ? 'border-stone-900 ring-1 ring-stone-900 z-10'
                        : isFiring && Math.abs(val) > 1e-6
                        ? 'border-stone-700/60'
                        : 'border-stone-200/80'
                    } ${editable && mode === 'qubo' ? 'cursor-text' : 'cursor-default'} ${
                      mode === 'qubo' && !isFiring && Math.abs(val) > 1e-6 ? 'opacity-60' : ''
                    }`}
                  >
                    {fmt(val)}
                    {mode === 'qubo' && isFiring && Math.abs(val) > 1e-6 && (
                      <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-current opacity-80" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Right Matrix Bracket */}
          <div className="w-2 border-r-[1.5px] border-t-[1.5px] border-b-[1.5px] border-stone-800 mt-6" />
        </div>
      </div>

      {/* Minimal Single-Line Readout */}
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-stone-500 border-t border-stone-100 pt-2">
        <span className="truncate text-stone-700">
          {hoveredReadout ??
            (editable && mode === 'qubo'
              ? 'Click any cell to edit Qᵢⱼ directly.'
              : 'Hover a cell to trace its variable contribution.')}
        </span>
        <span className="shrink-0">
          offset {fmt(mode === 'qubo' ? problem.offset : ising.offset)}
        </span>
      </div>
    </div>
  );
}
