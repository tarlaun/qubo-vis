import { QuboProblem, quboToIsing } from '../engine/qubo';
import { MathBlock } from './MathBlock';

interface MatrixHeatmapProps {
  problem: QuboProblem;
  bits: number[];
  mode: 'qubo' | 'ising';
  hoveredPair: [number, number] | null;
  onHoverPair: (pair: [number, number] | null) => void;
  onCellClick?: (i: number, j: number) => void;
}

function formatVal(v: number): string {
  const clean = Math.round(v * 100) / 100;
  return clean > 0 ? `+${clean}` : `${clean}`;
}

function getCellStyle(val: number, maxAbs: number): string {
  if (Math.abs(val) < 1e-6) {
    return 'bg-stone-50 text-stone-400 border-stone-200/80';
  }
  const intensity = Math.min(1, Math.abs(val) / Math.max(1, maxAbs));
  if (val < 0) {
    if (intensity > 0.65) return 'bg-teal-700 text-white border-teal-800';
    if (intensity > 0.3) return 'bg-teal-100 text-teal-950 border-teal-300';
    return 'bg-teal-50 text-teal-900 border-teal-200';
  } else {
    if (intensity > 0.65) return 'bg-amber-600 text-white border-amber-700';
    if (intensity > 0.3) return 'bg-amber-100 text-amber-950 border-amber-300';
    return 'bg-amber-50 text-amber-900 border-amber-200';
  }
}

export function MatrixHeatmap({
  problem,
  bits,
  mode,
  hoveredPair,
  onHoverPair,
  onCellClick,
}: MatrixHeatmapProps) {
  const { n, Q, labels } = problem;
  const ising = quboToIsing(problem);
  const spins = bits.map((b) => (b === 0 ? 1 : -1));

  // Find max magnitude for color scaling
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

  const hoveredInfo = (() => {
    if (!hoveredPair) return null;
    const [i, j] = hoveredPair;
    if (mode === 'qubo') {
      const val = Q[i][j];
      const active = i === j ? bits[i] === 1 : bits[i] === 1 && bits[j] === 1;
      if (i === j) {
        return `Linear bias on ${labels[i]}: ${formatVal(val)} · x_${i + 1} = ${bits[i]} → contributes ${active ? formatVal(val) : '0'}`;
      }
      return `Coupling (${labels[i]}, ${labels[j]}): ${formatVal(val)} · x_${i + 1}x_${j + 1} = ${bits[i] * bits[j]} → contributes ${active ? formatVal(val) : '0'}`;
    } else {
      if (i === j) {
        const val = ising.h[i];
        return `Local field h_${i + 1} on ${labels[i]}: ${formatVal(val)} · s_${i + 1} = ${spins[i] > 0 ? '+1' : '-1'} → contributes ${formatVal(val * spins[i])}`;
      }
      const val = ising.J[i][j];
      return `Spin coupling J_{${i + 1},${j + 1}}: ${formatVal(val)} · s_${i + 1}s_${j + 1} = ${spins[i] * spins[j] > 0 ? '+1' : '-1'} → contributes ${formatVal(val * spins[i] * spins[j])}`;
    }
  })();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between text-xs text-stone-500">
        <span>
          {mode === 'qubo' ? (
            <>
              Upper-triangular <MathBlock tex="Q_{ij}" /> matrix (diagonal = linear, off-diagonal = pairs)
            </>
          ) : (
            <>
              Ising fields <MathBlock tex="h_i" /> (diagonal) & couplings <MathBlock tex="J_{ij}" />
            </>
          )}
        </span>
        <span className="font-mono text-[11px] text-stone-500">
          offset = {formatVal(mode === 'qubo' ? problem.offset : ising.offset)}
        </span>
      </div>

      {/* Matrix Grid */}
      <div className="overflow-x-auto pb-1">
        <div
          className="inline-grid gap-1"
          style={{
            gridTemplateColumns: `auto repeat(${n}, minmax(44px, 1fr))`,
          }}
        >
          {/* Column headers */}
          <div />
          {labels.map((lbl, j) => (
            <div
              key={`col-${j}`}
              className="text-center text-[11px] font-mono text-stone-500 pb-1 truncate max-w-[60px]"
              title={lbl}
            >
              {mode === 'qubo' ? `x${j + 1}=${bits[j]}` : `s${j + 1}=${spins[j] > 0 ? '↑' : '↓'}`}
            </div>
          ))}

          {/* Rows */}
          {Array.from({ length: n }).map((_, i) => (
            <div key={`row-wrap-${i}`} className="contents">
              <div
                className="flex items-center justify-end pr-2 text-[11px] font-mono text-stone-500 whitespace-nowrap"
                title={labels[i]}
              >
                {labels[i].split(' ')[0]}
              </div>
              {Array.from({ length: n }).map((__, j) => {
                if (j < i) {
                  return (
                    <div
                      key={`empty-${i}-${j}`}
                      className="h-10 rounded border border-dashed border-stone-200/50 bg-stone-50/40"
                    />
                  );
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
                  hoveredPair && hoveredPair[0] === i && hoveredPair[1] === j;

                return (
                  <button
                    key={`cell-${i}-${j}`}
                    type="button"
                    onMouseEnter={() => onHoverPair([i, j])}
                    onMouseLeave={() => onHoverPair(null)}
                    onClick={() => onCellClick?.(i, j)}
                    className={`relative h-10 px-1.5 rounded border text-xs font-mono font-medium transition-all flex items-center justify-center ${getCellStyle(
                      val,
                      maxAbs
                    )} ${isHovered ? 'ring-2 ring-stone-900 scale-105 z-10' : ''} ${
                      mode === 'qubo' && isFiring && Math.abs(val) > 1e-6
                        ? 'shadow-sm ring-1 ring-stone-800/40'
                        : mode === 'qubo' && Math.abs(val) > 1e-6
                        ? 'opacity-70'
                        : ''
                    }`}
                  >
                    {Math.abs(val) < 1e-6 ? '0' : formatVal(val)}
                    {mode === 'qubo' && isFiring && Math.abs(val) > 1e-6 && (
                      <span
                        className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-stone-900"
                        title="Active in current bitstring"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Live Hover / Active Explanation */}
      <div className="min-h-[28px] rounded-md bg-stone-100/80 border border-stone-200 px-3 py-1.5 text-xs text-stone-700 font-mono flex items-center justify-between gap-2">
        {hoveredInfo ? (
          <span>{hoveredInfo}</span>
        ) : (
          <span className="text-stone-500 font-sans">
            Hover any cell to inspect its role in the puzzle. Black dots mark terms currently active (
            {mode === 'qubo' ? 'x = 1' : 'non-zero'}).
          </span>
        )}
      </div>
    </div>
  );
}
