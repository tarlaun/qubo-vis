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
    title: 'The Dinner Table Puzzle (Max-Cut)',
    problemStatement:
      'You are seating 5 guests at two dinner tables: Table 0 (white) and Table 1 (black). Guests connected by a line don’t get along—so you want them at opposite tables! Each line’s number (1 or 2) is how badly they clash. Separate as much tension as possible: green lines mean separated, red dashed lines mean stuck at the same table.',
    mathTex:
      'E(x) = -\\sum_{(i,j)\\in E} w_{ij}(x_i - x_j)^2 = \\sum_{(i,j)\\in E} w_{ij}(-x_i - x_j + 2x_i x_j)',
    mathNote:
      'Because xᵢ ∈ {0, 1} satisfies xᵢ² = xᵢ, squaring (xᵢ − xⱼ)² turns "are they at different tables?" into simple linear and pairwise QUBO terms. Lower energy = more separated rivals.',
    quiz: {
      question: 'Why does sitting two rivals both at Table 1 (xᵢ = xⱼ = 1) add +2wᵢⱼ in the matrix?',
      options: [
        'It cancels the −wᵢⱼ − wᵢⱼ reward they got individually, leaving 0 total reward.',
        'Positive entries force both guests to sit at Table 1.',
      ],
      correctIndex: 0,
      explanation:
        'Each guest gets −wᵢⱼ when x = 1. If both sit at Table 1, −wᵢⱼ − wᵢⱼ + 2wᵢⱼ = 0—zero reward because they weren’t separated.',
    },
  },
  {
    id: 'ch-penalty',
    presetId: 'server-cardinality',
    num: '02',
    label: 'Constraints',
    title: 'Picking Servers on a Budget',
    problemStatement:
      'Four cloud servers cost $2, $3, $5, and $4/hr to run, and your app requires keeping exactly 2 servers online (k = 2) at the lowest cost. QUBO formulas don’t have an "if count == 2" rule, so we charge a fine P whenever the count is wrong—drag P down to 1.0 below and watch the solver cheat by turning off servers to save money!',
    mathTex:
      'E(x) = \\sum_i c_i x_i + P\\!\\left(\\sum_i x_i - k\\right)^2 = \\sum_i \\bigl(c_i + P(1-2k)\\bigr)x_i + \\sum_{i<j} 2P\\,x_i x_j + Pk^2',
    mathNote:
      'Squaring the rule (∑xᵢ − k)² creates a zero fine only when exactly k servers are on, and turns a counting rule into pairwise QUBO couplings.',
    quiz: {
      question: 'With costs $2, $3, $5, $4 and k = 2, why does the solver cheat when P = 1?',
      options: [
        'Turning on just 1 server ($2 + $1 fine = 3) is cheaper than any legal 2-server pair ($2 + $3 = 5).',
        'The cheapest 2-server pair still uniquely wins.',
      ],
      correctIndex: 0,
      explanation:
        'At P = 1, saving $3 by dropping a server beats paying the $1 fine—so P must be larger than the cost gap.',
    },
  },
  {
    id: 'ch-ising',
    presetId: 'frustrated-ising',
    num: '03',
    label: 'Ising Spins',
    title: 'From 0/1 Switches to Tiny Magnets',
    problemStatement:
      'Real quantum chips don’t store 0 and 1—their qubits behave like tiny magnets pointing Up (+1) or Down (−1). Here, 4 magnets are wired so connected pairs want to point in opposite directions (except s₃–s₄, which wants to match). Try flipping the triangle s₁–s₂–s₃: no matter what you pick, at least one bond stays unsatisfied!',
    mathTex:
      'x_i = \\frac{1 - s_i}{2} \\quad \\Longrightarrow \\quad H(s) = E_0 + \\sum_i h_i s_i + \\sum_{i<j} J_{ij} s_i s_j',
    mathNote:
      'Swapping xᵢ = (1 − sᵢ)/2 keeps every state’s exact energy the same, turning QUBO weights into magnetic fields hᵢ and magnet-to-magnet couplings Jᵢⱼ.',
    quiz: {
      question: 'In a triangle of 3 magnets that all want opposite neighbors, can all 3 lines turn green?',
      options: [
        'No — at least one pair is always forced to match (called frustration).',
        'Yes — if all three point down.',
      ],
      correctIndex: 0,
      explanation:
        'If s₁ is Up and s₂ is Down, then s₃ cannot be opposite to both at once.',
    },
  },
  {
    id: 'ch-quantum',
    presetId: 'party-maxcut',
    num: '04',
    label: 'Quantum Solvers',
    title: 'How Quantum Solvers Search the Map',
    problemStatement:
      'Once our dinner-table puzzle is written as an energy map, how does a quantum computer find the best seating? QAOA works like tuning wave interference: click anywhere on the (γ, β) map below—or hit Snap to Best—and watch the blue probability bars pile onto the optimal seatings!',
    mathTex:
      '|\\psi(\\gamma, \\beta)\\rangle = \\left(\\prod_{k=1}^n e^{-i\\beta X_k}\\right) e^{-i\\gamma H_C} |+\\rangle^{\\otimes n}',
    mathNote:
      'The cost step (γ) shifts each answer’s wave phase by its energy; the mixer step (β) blends neighboring answers so low-energy waves reinforce each other.',
    quiz: {
      question: 'Why does Quantum Annealing beat classical heat on tall, thin energy walls?',
      options: [
        'Quantum waves can tunnel straight through thin walls instead of climbing over the top.',
        'Quantum computers ignore wall height and width completely.',
      ],
      correctIndex: 0,
      explanation:
        'Classical walkers must climb over the peak (exponential in height), while quantum tunneling depends mainly on wall thickness.',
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
