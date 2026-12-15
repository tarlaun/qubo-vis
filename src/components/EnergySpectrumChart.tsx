import { QuboSpectrum, bitsToString } from '../engine/qubo';

interface EnergySpectrumChartProps {
  spectrum: QuboSpectrum;
  currentBits: number[];
  onSelectBits: (bits: number[]) => void;
  qaoaProbs?: number[];
}

export function EnergySpectrumChart({
  spectrum,
  currentBits,
  onSelectBits,
  qaoaProbs,
}: EnergySpectrumChartProps) {
  const currentBitstring = bitsToString(currentBits);
  const { sortedEntries, minEnergy, maxEnergy } = spectrum;

  // Show up to 32 lowest-energy states (plus ensure current state is visible)
  const maxShown = 32;
  let visible = sortedEntries.slice(0, maxShown);
  if (!visible.some((e) => e.bitstring === currentBitstring)) {
    const currentEntry = sortedEntries.find((e) => e.bitstring === currentBitstring);
    if (currentEntry) {
      visible = [...visible.slice(0, maxShown - 1), currentEntry];
    }
  }

  const range = Math.max(1, maxEnergy - minEnergy);
  const hasInfeasible = sortedEntries.some((e) => !e.feasible);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
        <span>
          Showing {visible.length} of {sortedEntries.length} total bitstrings (sorted lowest → highest energy)
        </span>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-teal-600 inline-block" /> Optimal
          </span>
          {hasInfeasible && (
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-300 inline-block" /> Violates constraint
            </span>
          )}
          {qaoaProbs && (
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block" /> QAOA Prob
            </span>
          )}
        </div>
      </div>

      {/* Interactive bar spectrum */}
      <div className="relative rounded-lg border border-stone-200 bg-white p-3">
        <div className="flex items-end gap-1 h-40 overflow-x-auto pb-6 pt-4">
          {visible.map((entry) => {
            const isSelected = entry.bitstring === currentBitstring;
            // Bar height proportional to normalized energy above min (shifted so min still has visible bar)
            const norm = (entry.energy - minEnergy) / range;
            const barHeightPct = 18 + norm * 78;
            const prob = qaoaProbs ? qaoaProbs[entry.index] : 0;

            let barColor = 'bg-stone-300 hover:bg-stone-400';
            if (!entry.feasible) {
              barColor = 'bg-rose-200 hover:bg-rose-300 border border-dashed border-rose-400';
            } else if (entry.isGroundState) {
              barColor = 'bg-teal-600 hover:bg-teal-700';
            }
            if (isSelected) {
              barColor += ' ring-2 ring-stone-900 ring-offset-1';
            }

            return (
              <button
                key={entry.bitstring}
                type="button"
                onClick={() => onSelectBits(entry.bits)}
                title={`Bitstring ${entry.bitstring} | Energy: ${entry.energy}${
                  hasInfeasible ? (entry.feasible ? ' (Valid)' : ' (Invalid)') : ''
                }${qaoaProbs ? ` | QAOA Prob: ${(prob * 100).toFixed(1)}%` : ''}`}
                className="group relative flex-1 min-w-[16px] h-full flex flex-col justify-end items-center focus:outline-none"
              >
                {/* QAOA probability dot/bar indicator above */}
                {qaoaProbs && prob > 0.005 && (
                  <div
                    className="absolute top-0 w-2 rounded-full bg-indigo-500/80 transition-all"
                    style={{ height: `${Math.min(100, prob * 180)}%` }}
                  />
                )}

                {/* Value on hover or selected */}
                <span
                  className={`text-[10px] font-mono mb-1 transition-opacity ${
                    isSelected
                      ? 'opacity-100 font-semibold text-stone-900'
                      : 'opacity-0 group-hover:opacity-100 text-stone-600'
                  }`}
                >
                  {entry.energy}
                </span>

                <div
                  className={`w-full rounded-t transition-all ${barColor}`}
                  style={{ height: `${barHeightPct}%` }}
                />

                {/* Bitstring label */}
                <span
                  className={`absolute -bottom-5 text-[9px] font-mono tracking-tighter whitespace-nowrap ${
                    isSelected ? 'text-stone-900 font-bold' : 'text-stone-400'
                  }`}
                >
                  {visible.length <= 16 ? entry.bitstring : isSelected ? entry.bitstring : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-stone-500">
        Click any bar to inspect that bitstring in the puzzle and matrix above. Lower bars represent lower energy (better solutions).
      </p>
    </div>
  );
}
