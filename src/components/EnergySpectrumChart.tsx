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

  const svgW = 680;
  const svgH = 168;
  const padL = 36;
  const padR = 12;
  const padT = qaoaProbs ? 28 : 16;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const stepX = plotW / Math.max(1, visible.length);

  // Map energy -> y coordinate (minEnergy at bottom, maxEnergy at top)
  const yOf = (e: number) => padT + plotH - ((e - minEnergy) / range) * plotH;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
        <span className="font-mono tabular-nums">
          {visible.length}/{sortedEntries.length} states · min E = {minEnergy} · max E = {maxEnergy}
        </span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0d6e6e]" /> Optimal
          </span>
          {hasInfeasible && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full border border-[#b91c1c] bg-white" /> Violates rule
            </span>
          )}
          {qaoaProbs && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-[#2541b2]" /> QAOA P(z)
            </span>
          )}
        </div>
      </div>

      <div className="rounded-md border border-[#e4e2dc] bg-white px-2 pt-2 pb-1">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 select-none">
          {/* Subtle horizontal reference lines */}
          {[0, 0.5, 1].map((frac) => {
            const y = padT + frac * plotH;
            const val = Math.round((maxEnergy - frac * range) * 10) / 10;
            return (
              <g key={frac}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke="#f0eee9"
                  strokeWidth={1}
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="text-[9px] font-mono fill-stone-400"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Baseline */}
          <line
            x1={padL}
            y1={padT + plotH}
            x2={svgW - padR}
            y2={padT + plotH}
            stroke="#d6d3cd"
            strokeWidth={1}
          />

          {/* Stem / lollipop points + optional QAOA probability bars */}
          {visible.map((entry, idx) => {
            const cx = padL + (idx + 0.5) * stepX;
            const cy = yOf(entry.energy);
            const isSelected = entry.bitstring === currentBitstring;
            const prob = qaoaProbs ? qaoaProbs[entry.index] : 0;

            const color = !entry.feasible
              ? '#b91c1c'
              : entry.isGroundState
              ? '#0d6e6e'
              : '#78716c';

            const showLabel =
              visible.length <= 16 || isSelected;

            return (
              <g
                key={entry.bitstring}
                onClick={() => onSelectBits(entry.bits)}
                className="cursor-pointer group"
              >
                {/* Invisible wider hit target */}
                <rect
                  x={cx - stepX / 2}
                  y={0}
                  width={stepX}
                  height={svgH}
                  fill="transparent"
                />

                {/* QAOA probability bar hanging down from top */}
                {qaoaProbs && prob > 0.002 && (
                  <rect
                    x={cx - Math.min(6, stepX * 0.28)}
                    y={4}
                    width={Math.min(12, stepX * 0.56)}
                    height={Math.max(2, prob * 72)}
                    rx={1.5}
                    fill="#2541b2"
                    opacity={isSelected ? 0.95 : 0.72}
                  />
                )}

                {/* Vertical stem */}
                <line
                  x1={cx}
                  y1={padT + plotH}
                  x2={cx}
                  y2={cy}
                  stroke={isSelected ? '#141413' : color}
                  strokeWidth={isSelected ? 2 : 1.25}
                  strokeDasharray={!entry.feasible ? '2,2' : undefined}
                  opacity={isSelected ? 1 : 0.65}
                />

                {/* Selected vertical highlight */}
                {isSelected && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={7.5}
                    fill="none"
                    stroke="#141413"
                    strokeWidth={1.25}
                  />
                )}

                {/* Lollipop head */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={entry.isGroundState || isSelected ? 4.2 : 3.2}
                  fill={!entry.feasible ? '#ffffff' : color}
                  stroke={color}
                  strokeWidth={1.6}
                />

                {/* Bitstring tick label */}
                {showLabel && (
                  <text
                    x={cx}
                    y={svgH - 8}
                    textAnchor="middle"
                    className={`text-[9px] font-mono ${
                      isSelected ? 'fill-stone-900 font-bold' : 'fill-stone-400'
                    }`}
                  >
                    {entry.bitstring}
                  </text>
                )}

                <title>
                  {`${entry.bitstring} · E=${entry.energy}${
                    hasInfeasible ? (entry.feasible ? ' (valid)' : ' (invalid)') : ''
                  }${qaoaProbs ? ` · P=${(prob * 100).toFixed(1)}%` : ''}`}
                </title>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
