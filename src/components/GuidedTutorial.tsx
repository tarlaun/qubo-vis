import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { MathBlock } from './MathBlock';

export interface ChapterContent {
  id: string;
  presetId: string;
  num: string;
  label: string;
  title: string;
  problemStatement: string;
  mathTex: string;
  mathNote: string;
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export const CHAPTERS: ChapterContent[] = [
  {
    id: 'ch-maxcut',
    presetId: 'party-maxcut',
    num: '01',
    label: 'Max-Cut',
    title: 'Turning Pairwise Conflicts into Energy',
    problemStatement:
      'Goal: Split 5 guests between Table 0 and Table 1 to maximize the total weight of separated rival pairs. Using binary idempotence xᵢ² = xᵢ, each rivalry edge (i, j) maps to −wᵢⱼ(xᵢ − xⱼ)² = −wᵢⱼxᵢ − wᵢⱼxⱼ + 2wᵢⱼxᵢxⱼ.',
    mathTex:
      'E(x) = -\\sum_{(i,j)\\in E} w_{ij}(x_i - x_j)^2 = \\sum_{(i,j)\\in E} w_{ij}(-x_i - x_j + 2x_i x_j)',
    mathNote:
      'Each cut edge lowers E by wᵢⱼ. If both rivals sit at Table 1, the +2wᵢⱼ cross term cancels both −wᵢⱼ bonuses.',
    quiz: {
      question: 'Why is the off-diagonal entry Qᵢⱼ = +2wᵢⱼ positive for rivals?',
      options: [
        'It cancels the −wᵢⱼ − wᵢⱼ linear reward when both rivals sit at Table 1.',
        'Positive entries force both variables to equal 1.',
      ],
      correctIndex: 0,
      explanation:
        'When xᵢ = xⱼ = 1, the sum is −wᵢⱼ − wᵢⱼ + 2wᵢⱼ = 0—zero reward because the edge was not cut.',
    },
  },
  {
    id: 'ch-penalty',
    presetId: 'server-cardinality',
    num: '02',
    label: 'Constraints',
    title: 'Minimum-Cost Allocation with a Penalty Term',
    problemStatement:
      'Problem: Four servers cost $2, $3, $5, and $4/hr to operate, and you must keep exactly k = 2 servers online. Since QUBO has no if-statements, we add P(∑xᵢ − k)²—try lowering P to 1.0 or editing costs below to see how an under-penalized QUBO cheats.',
    mathTex:
      'E(x) = \\sum_i c_i x_i + P\\!\\left(\\sum_i x_i - k\\right)^2 = \\sum_i \\bigl(c_i + P(1-2k)\\bigr)x_i + \\sum_{i<j} 2P\\,x_i x_j + Pk^2',
    mathNote:
      'Squaring the rule converts a global count constraint into diagonal biases P(1−2k) and pairwise couplings 2P.',
    quiz: {
      question: 'With costs $2, $3, $5, $4 and k = 2, what happens at P = 1?',
      options: [
        'Running only 1 server (E = 2 + 1 = 3) or 0 servers (E = 4) beats the cheapest legal pair (E = 5).',
        'The cheapest 2-server pair still uniquely wins.',
      ],
      correctIndex: 0,
      explanation:
        'At P = 1, saving $3 by turning off a server outweighs the $1 penalty—so P must exceed the marginal cost gap.',
    },
  },
  {
    id: 'ch-ising',
    presetId: 'frustrated-ising',
    num: '03',
    label: 'Ising Spins',
    title: 'From Binary Bits to Quantum Magnets',
    problemStatement:
      'Quantum annealers and QAOA circuits act on spin variables sᵢ ∈ {+1, −1} rather than {0, 1}. Substituting xᵢ = (1 − sᵢ)/2 preserves every single energy level identically while mapping Q into local fields hᵢ and couplings Jᵢⱼ.',
    mathTex:
      'x_i = \\frac{1 - s_i}{2} \\quad \\Longrightarrow \\quad H(s) = E_0 + \\sum_i h_i s_i + \\sum_{i<j} J_{ij} s_i s_j',
    mathNote:
      'Notice the 3-spin triangle: when every bond prefers opposite spins (Jᵢⱼ > 0), at least one bond stays frustrated.',
    quiz: {
      question: 'Can 3 mutually anti-aligned spins (J > 0) satisfy all 3 edges at once?',
      options: [
        'No — at least one edge must stay unsatisfied (geometric frustration).',
        'Yes — if all three point down.',
      ],
      correctIndex: 0,
      explanation:
        'Correct: if s₁ = +1 and s₂ = −1, then s₃ cannot oppose both simultaneously.',
    },
  },
  {
    id: 'ch-quantum',
    presetId: 'party-maxcut',
    num: '04',
    label: 'Quantum Solvers',
    title: 'QAOA Phase Interference & Tunneling',
    problemStatement:
      'In QAOA, the cost layer e^(−iγH) rotates each bitstring’s quantum phase proportional to its energy, and the mixer e^(−iβX) interferes neighboring states. Click the dark valley on the (γ, β) heatmap below to concentrate probability on the ground state.',
    mathTex:
      '|\\psi(\\gamma, \\beta)\\rangle = \\left(\\prod_{k=1}^n e^{-i\\beta X_k}\\right) e^{-i\\gamma H_C} |+\\rangle^{\\otimes n}',
    mathNote:
      'Without the mixer (β = 0), phase rotations alone leave all measurement probabilities uniform at 1/2ⁿ.',
    quiz: {
      question: 'Why does Quantum Annealing outperform thermal hopping on tall, narrow barriers?',
      options: [
        'Tunneling decays with barrier width, whereas thermal hopping decays exponentially with barrier height.',
        'Quantum annealers ignore barrier width completely.',
      ],
      correctIndex: 0,
      explanation:
        'Exactly: thin high spikes trap thermal walkers, while quantum wavepackets tunnel through narrow barriers.',
    },
  },
];

interface GuidedTutorialProps {
  activeChapterId: string;
  onSelectChapter: (chapter: ChapterContent) => void;
  onOpenSandbox: () => void;
  isSandbox: boolean;
}

export function GuidedTutorial({
  activeChapterId,
  onSelectChapter,
  onOpenSandbox,
  isSandbox,
}: GuidedTutorialProps) {
  const [showMath, setShowMath] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  const chapter = CHAPTERS.find((c) => c.id === activeChapterId) ?? CHAPTERS[0];
  const userChoice = selectedAnswers[chapter.id];

  return (
    <section className="flex flex-col gap-5">
      {/* Minimal Architectural Tab Navigation */}
      <nav className="flex flex-wrap items-center gap-6 border-b border-[#e4e2dc]">
        {CHAPTERS.map((ch) => {
          const active = !isSandbox && ch.id === chapter.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => onSelectChapter(ch)}
              className={`pb-2.5 text-xs tracking-tight border-b-2 -mb-px transition-colors flex items-center gap-1.5 ${
                active
                  ? 'border-stone-900 text-stone-900 font-semibold'
                  : 'border-transparent text-stone-500 hover:text-stone-900'
              }`}
            >
              <span className="font-mono text-[11px] text-stone-400">{ch.num}</span>
              <span>{ch.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenSandbox}
          className={`pb-2.5 text-xs tracking-tight border-b-2 -mb-px transition-colors flex items-center gap-1.5 ${
            isSandbox
              ? 'border-[#2541b2] text-[#2541b2] font-semibold'
              : 'border-transparent text-stone-500 hover:text-stone-900'
          }`}
        >
          <span className="font-mono text-[11px] opacity-60">05</span>
          <span>Formula Studio</span>
        </button>
      </nav>

      {/* Editorial Brief */}
      {!isSandbox ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 flex flex-col gap-2.5">
            <h2 className="text-2xl font-medium text-stone-900 tracking-tight">
              {chapter.title}
            </h2>
            <p className="text-sm text-stone-700 leading-relaxed max-w-2xl">
              {chapter.problemStatement}
            </p>

            <div>
              <button
                type="button"
                onClick={() => setShowMath((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-mono text-stone-500 hover:text-stone-900"
              >
                {showMath ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                {showMath ? 'Hide derivation' : 'Show derivation'}
              </button>
              {showMath && (
                <div className="mt-2.5 rounded-md border border-[#e4e2dc] bg-white px-4 py-3 flex flex-col gap-1.5 overflow-x-auto">
                  <MathBlock tex={chapter.mathTex} display className="text-sm text-stone-900" />
                  <p className="text-xs text-stone-500">{chapter.mathNote}</p>
                </div>
              )}
            </div>
          </div>

          {/* Compact Intuition Check */}
          <div className="lg:col-span-4 rounded-md border border-[#e4e2dc] bg-white p-3.5 flex flex-col gap-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
              Intuition Check
            </div>
            <p className="text-xs font-medium text-stone-800 leading-snug">
              {chapter.quiz.question}
            </p>
            <div className="flex flex-col gap-1.5">
              {chapter.quiz.options.map((opt, idx) => {
                const chosen = userChoice === idx;
                const correct = idx === chapter.quiz.correctIndex;
                let cls = 'border-[#e4e2dc] bg-[#faf9f6] text-stone-700 hover:border-stone-400';
                if (userChoice !== undefined) {
                  if (correct) cls = 'border-[#0d6e6e] bg-[#f2f8f8] text-[#0d4f4f] font-medium';
                  else if (chosen) cls = 'border-[#b91c1c] bg-rose-50/50 text-[#7f1d1d]';
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setSelectedAnswers((prev) => ({ ...prev, [chapter.id]: idx }))
                    }
                    className={`text-left text-[11.5px] px-2.5 py-1.5 rounded-sm border transition-colors ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {userChoice !== undefined && (
              <p className="text-[11px] text-stone-500 leading-relaxed border-t border-stone-100 pt-1.5">
                {chapter.quiz.explanation}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-medium text-stone-900 tracking-tight">
            Interactive Formula Studio
          </h2>
          <p className="text-sm text-stone-600 max-w-2xl">
            Type any binary expression below—or edit matrix cells directly—to see how algebraic objectives and squared constraints compile into <MathBlock tex="Q" />, Ising couplings, and QAOA interference.
          </p>
        </div>
      )}
    </section>
  );
}
